import typing
from collections import defaultdict
from datetime import datetime

from app.db.models import Assignment, AssignmentHistory, Registration, User
from app.db.repositories.base import DataModel, GenericRepository, QueryModel
from app.hooks.assignment_created import AssignmentCreatedHook
from app.hooks.invalidate_ai_summary import InvalidateSummaryHook
from sqlalchemy import or_, select


class AssignmentModel(DataModel):
    """
    A flat assignment row.

    Only IDs of the related registrations are carried, so a repository
    method can never accidentally embed and disclose nested registrations.
    The GraphQL layer resolves each side through an authorized dataloader.
    """

    parent_id: str
    child_id: str
    assigner_id: str
    created_date: datetime
    type: str


class AssignmentQueryModel(QueryModel):
    registration_id: str | None = None
    registration_ids: list[str] | None = None


class AssignmentRepository(
    GenericRepository[AssignmentModel, AssignmentQueryModel, Assignment]
):
    async def create(
        self, parent_id: str, child_id: str, type: str = "default"
    ) -> str | None:
        await self.utils.check_feature("assignment_management")
        own_id = await self.utils.subject_id
        writable_registrations = await self.utils.writable_registrations

        async with self.session() as session:
            # A pair may hold one assignment per type, so a coach can also be
            # the supervisor of the same registration.
            stmt = (
                select(Assignment)
                .where(Assignment.parent_id == parent_id)
                .where(Assignment.child_id == child_id)
                .where(Assignment.type == type)
            )
            existing = await session.scalar(stmt)
            if existing:
                return None

            stmt = select(User.registration_id).where(User.id == own_id)
            assigner_id = await session.scalar(stmt)
            if not assigner_id:
                return None

            stmt = (
                select(Registration.id)
                .where(Registration.id == parent_id)
                .where(Registration.id.in_(writable_registrations))
            )
            valid_parent_id = await session.scalar(stmt)
            if not valid_parent_id:
                return None

            stmt = (
                select(Registration.id)
                .where(Registration.id == child_id)
                .where(Registration.id.in_(writable_registrations))
            )
            valid_child_id = await session.scalar(stmt)
            if not valid_child_id:
                return None

            db_assignment = Assignment(
                parent_id=valid_parent_id,
                child_id=valid_child_id,
                assigner_id=assigner_id,
                type=type,
            )
            session.add(db_assignment)
            await session.commit()
            await session.refresh(db_assignment)

            # Capture analytics for both participants.
            await AssignmentCreatedHook().evaluate(db_assignment.id)

            await InvalidateSummaryHook().evaluate(db_assignment.child_id)

            await self.audit_log(
                db_assignment.id,
                "assignment",
                "create",
                None,
                AssignmentModel.model_validate(db_assignment),
            )
            return db_assignment.id

    async def read(self, id: str) -> AssignmentModel | None:
        """
        Read an assignment, authorized for the current subject.

        An assignment is visible when any of the registrations involved (parent, child, or assigner)
        is a registration the subject can read.
        """
        readable_registrations = await self.utils.readable_registrations

        stmt = (
            select(Assignment)
            .where(Assignment.id == id)
            .where(
                or_(
                    Assignment.parent_id.in_(readable_registrations),
                    Assignment.child_id.in_(readable_registrations),
                    Assignment.assigner_id.in_(readable_registrations),
                )
            )
        )
        async with self.session() as session:
            result = await session.scalar(stmt)
            if result:
                await self.audit_log(id, "assignment", "read")
                return AssignmentModel.model_validate(result)
            return None

    async def delete(self, id: str) -> bool:
        await self.utils.check_feature("assignment_management")
        writable_registrations = await self.utils.writable_registrations

        stmt = (
            select(Assignment)
            .where(Assignment.id == id)
            .where(Assignment.parent_id.in_(writable_registrations))
            .where(Assignment.child_id.in_(writable_registrations))
        )
        async with self.session() as session:
            db_assignment = await session.scalar(stmt)
            if not db_assignment:
                return False

            before = AssignmentModel.model_validate(db_assignment)

            await session.delete(db_assignment)

            history = AssignmentHistory(
                assigner_id=db_assignment.assigner_id,
                parent_id=db_assignment.parent_id,
                child_id=db_assignment.child_id,
                type=db_assignment.type,
                orig_id=db_assignment.id,
                modified_by=await self.utils.subject_id,
                modified_reason="deleted",
            )
            session.add(history)
            await session.commit()

            await InvalidateSummaryHook().evaluate(db_assignment.child_id)

            await self.audit_log(db_assignment.id, "assignment", "delete", before)

        return True

    async def list(self, query: AssignmentQueryModel) -> list[AssignmentModel]:
        """List assignments, limited to registrations the subject can read."""
        readable_registrations = await self.utils.readable_registrations

        stmt = (
            select(Assignment)
            .where(
                or_(
                    Assignment.parent_id.in_(readable_registrations),
                    Assignment.child_id.in_(readable_registrations),
                    Assignment.assigner_id.in_(readable_registrations),
                )
            )
            .offset(query.start)
        )
        if query.limit > 0:
            stmt = stmt.limit(query.limit)

        if query.registration_id:
            stmt = stmt.where(
                (Assignment.parent_id == query.registration_id)
                | (Assignment.child_id == query.registration_id)
            )

        async with self.session() as session:
            results = await session.scalars(stmt)
            models = [AssignmentModel.model_validate(r) for r in results]
            await self.audit_log([model.id for model in models], "assignment", "read")
            return models

    async def list_by_registrations(
        self, registration_ids: typing.List[str]
    ) -> typing.List[typing.List[AssignmentModel]]:

        stmt = (
            select(Assignment, Registration)
            .where(
                (Assignment.parent_id == Registration.id)
                | (Assignment.child_id == Registration.id)
            )
            .where(Registration.id.in_(registration_ids))
            .where(Registration.id.in_(await self.utils.readable_registrations))
        )

        assignments = defaultdict(list)

        async with self.session() as session:
            results = (await session.execute(stmt)).fetchall()

            for assignment, registration in results:
                assignments[registration.id].append(
                    AssignmentModel.model_validate(assignment)
                )

        await self.audit_log(
            [model.id for items in assignments.values() for model in items],
            "assignment",
            "read",
        )

        return [assignments[id_] for id_ in registration_ids]
