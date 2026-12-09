import datetime
from collections import defaultdict
from typing import Any

from app.db.models import Activity, ActivityHistory, ActivityType, Registration
from app.db.repositories.base import (
    DataModel,
    GenericRepository,
    QueryModel,
    no_audit,
)
from app.hooks.activity_created import ActivityCreatedHook
from app.hooks.data_change import RegDataChangeHook
from app.hooks.invalidate_ai_summary import InvalidateSummaryHook
from pydantic import Field
from sqlalchemy import func, or_, select


class ActivityTypeModel(DataModel):
    name: str
    category: str | None = None
    description: str
    fields: Any
    required_role_ids: list[str]
    sort_order: int


class ActivityTypeQueryModel(QueryModel):
    pass


class ActivityModel(DataModel):
    activity_date: datetime.datetime = Field(serialization_alias="date")
    activity_type_id: str
    assigned_to_id: str
    assigned_by_id: str | None
    assigned_by_name: str | None
    notes: str | None = None
    data: Any


class ActivityQueryModel(QueryModel):
    registration_ids: list[str] | None = None


class ActivityTypeRepository(
    GenericRepository[ActivityTypeModel, ActivityTypeQueryModel, ActivityType]
):
    @no_audit
    async def list_by_registrations(
        self, registration_ids: list[str]
    ) -> list[list[ActivityTypeModel]]:
        """
        Query a list of activity types for each registration_id.
        Returns a list of lists.
        """
        all_data = defaultdict(list)

        # noinspection PyTypeChecker
        stmt = (
            select(ActivityType, Registration.id)
            .where(ActivityType.required_role_ids.any(Registration.role_id))
            .where(Registration.id.in_(registration_ids))
            .where(Registration.id.in_(await self.utils.readable_registrations))
            .where(ActivityType.category != "Unpublished")
            .order_by(ActivityType.sort_order)
        )

        async with self.session() as session:
            results = (await session.execute(stmt)).fetchall()

            for activity_type, registration_id in results:
                data = ActivityTypeModel.model_validate(activity_type)
                all_data[registration_id].append(data)

        # Preserve order.
        return [all_data[id_] for id_ in registration_ids]

    async def create(
        self,
        name: str,
        description: str | None = None,
        category: str | None = None,
        fields: dict | None = None,
        required_role_ids: list[str] | None = None,
    ) -> str:
        await self.utils.check_feature("activity_management")

        async with self.session() as session:
            stmt = func.count(ActivityType.id)
            count = await session.scalar(stmt)

            db_activity_type = ActivityType(
                name=name,
                description=description or "",
                category=category,
                fields=fields or {},
                required_role_ids=required_role_ids or [],
                sort_order=count + 1,
            )

            session.add(db_activity_type)
            await session.commit()
            await session.refresh(db_activity_type)

            await self.audit_log(
                db_activity_type.id,
                "activitytype",
                "create",
                None,
                ActivityTypeModel.model_validate(db_activity_type),
            )
            return db_activity_type.id

    async def update(
        self,
        id: str,
        name: str | None = None,
        description: str | None = None,
        category: str | None = None,
        fields: dict | None = None,
        required_role_ids: list[str] | None = None,
        sort_order: int | None = None,
    ) -> bool:
        await self.utils.check_feature("activity_management")

        stmt = select(ActivityType).where(ActivityType.id == id)
        async with self.session() as session:
            db_activity_type = await session.scalar(stmt)
            if not db_activity_type:
                return False

            before = ActivityTypeModel.model_validate(db_activity_type)

            if name is not None:
                db_activity_type.name = name
            if description is not None:
                db_activity_type.description = description
            if category is not None:
                db_activity_type.category = category
            if fields is not None:
                db_activity_type.fields = fields
            if required_role_ids is not None:
                db_activity_type.required_role_ids = required_role_ids
            if sort_order is not None:
                db_activity_type.sort_order = sort_order

            await session.commit()
            await session.refresh(db_activity_type)

            await self.audit_log(
                id,
                "activitytype",
                "update",
                before,
                ActivityTypeModel.model_validate(db_activity_type),
            )

            dependant_stmt = select(Activity.assigned_to_id).where(
                Activity.activity_type_id == id
            )
            dependant_ids = await session.scalars(dependant_stmt)
            for registration_id in dependant_ids:
                await RegDataChangeHook().evaluate(registration_id)

            stmt = select(Registration.id).where(
                Registration.role_id.in_(db_activity_type.required_role_ids)
            )
            registrations = await session.scalars(stmt)
            for registration_id in registrations:
                await InvalidateSummaryHook().evaluate(registration_id)

        return True

    async def update_order(self, ids: list[str]) -> bool:
        await self.utils.check_feature("activity_management")

        async with self.session() as session:
            for index, id in enumerate(ids):
                stmt = select(ActivityType).where(ActivityType.id == id)
                db_activity_type = await session.scalar(stmt)
                if db_activity_type:
                    db_activity_type.sort_order = index

            await session.commit()

        await self.audit_log(ids, "activitytype", "update")
        return True

    async def delete(self, id: str) -> bool:
        await self.utils.check_feature("activity_management")

        async with self.session() as session:
            stmt = select(Activity).where(Activity.activity_type_id == id)
            db_activity = await session.scalar(stmt)
            if db_activity:
                return False

            stmt = select(ActivityType).where(ActivityType.id == id)
            db_activity_type = await session.scalar(stmt)
            if not db_activity_type:
                return False

            before = ActivityTypeModel.model_validate(db_activity_type)

            dependant_stmt = select(Activity.assigned_to_id).where(
                Activity.activity_type_id == id
            )
            dependant_ids = await session.scalars(dependant_stmt)
            for registration_id in dependant_ids:
                await RegDataChangeHook().evaluate(registration_id)

            stmt = select(Registration.id).where(
                Registration.role_id.in_(db_activity_type.required_role_ids)
            )
            registrations = await session.scalars(stmt)
            for registration_id in registrations:
                await InvalidateSummaryHook().evaluate(registration_id)

            await session.delete(db_activity_type)
            await session.commit()

        await self.audit_log(id, "activitytype", "delete", before)
        return True


class ActivityRepository(
    GenericRepository[ActivityModel, ActivityQueryModel, Activity]
):

    async def read(self, id: str) -> ActivityModel | None:
        """
        Read an activity, authorized for the current subject.

        An activity is visible when either participant is a registration the subject can read.
        """
        readable_registrations = await self.utils.readable_registrations

        stmt = (
            select(Activity)
            .where(Activity.id == id)
            .where(
                or_(
                    Activity.assigned_to_id.in_(readable_registrations),
                    Activity.assigned_by_id.in_(readable_registrations),
                )
            )
        )

        async with self.session() as session:
            result = await session.scalar(stmt)
            if result:
                await self.audit_log(id, "activity", "read")
                return ActivityModel.model_validate(result)
            return None

    async def create(
        self,
        type_id: str,
        date: datetime.datetime,
        assigned_to_id: str,
        assigned_by_id: str | None = None,
        assigned_by_name: str | None = None,
        notes: str | None = None,
        data: Any | None = None,
    ) -> str | None:
        await self.utils.check_feature("activity_management")
        writable_registrations = await self.utils.writable_registrations

        async with self.session() as session:
            stmt = (
                select(Registration)
                .where(Registration.id == assigned_to_id)
                .where(Registration.id.in_(writable_registrations))
            )
            assigned_to = await session.scalar(stmt)
            if not assigned_to:
                return None

            db_activity = Activity(
                activity_type_id=type_id,
                activity_date=date,
                assigned_to_id=assigned_to.id,
                notes=notes,
                data=data or {},
            )

            if assigned_by_name:
                db_activity.assigned_by_name = assigned_by_name
            elif assigned_by_id:
                stmt = (
                    select(Registration)
                    .where(Registration.id == assigned_by_id)
                    .where(Registration.id.in_(writable_registrations))
                )
                assigned_by = await session.scalar(stmt)
                if not assigned_by:
                    return None

                db_activity.assigned_by_id = assigned_by.id

            session.add(db_activity)
            await session.commit()
            await session.refresh(db_activity)

            # Capture analytics and notify the assigned user.
            await ActivityCreatedHook().evaluate(db_activity.id)

            await InvalidateSummaryHook().evaluate(db_activity.assigned_to_id)

            await self.audit_log(
                db_activity.id,
                "activity",
                "create",
                None,
                ActivityModel.model_validate(db_activity),
            )

            return db_activity.id

    async def update(
        self,
        id: str,
        date: datetime.datetime | None = None,
        assigned_by_id: str | None = None,
        assigned_by_name: str | None = None,
        type_id: str | None = None,
        notes: str | None = None,
        data: Any | None = None,
    ) -> bool:
        await self.utils.check_feature("activity_management")

        async with self.session() as session:
            writable_registrations = await self.utils.writable_registrations
            writable_registration_ids = await session.scalars(writable_registrations)

            stmt = (
                select(Activity)
                .where(Activity.id == id)
                .where(
                    or_(
                        Activity.assigned_to_id.in_(writable_registrations),
                        Activity.assigned_by_id.in_(writable_registrations),
                    )
                )
            )
            db_activity = await session.scalar(stmt)
            if not db_activity:
                return False

            before = ActivityModel.model_validate(db_activity)

            if date:
                db_activity.activity_date = date

            if assigned_by_name:
                db_activity.assigned_by_name = assigned_by_name
                db_activity.assigned_by_id = None
            elif assigned_by_id:
                if assigned_by_id not in writable_registration_ids:
                    return False
                db_activity.assigned_by_id = assigned_by_id
                db_activity.assigned_by_name = None

            if type_id:
                db_activity.activity_type_id = type_id

            if notes:
                db_activity.notes = notes

            if data is not None:
                db_activity.data = data

            history = ActivityHistory(
                activity_type_id=db_activity.activity_type_id,
                assigned_to_id=db_activity.assigned_to_id,
                assigned_by_id=db_activity.assigned_by_id,
                assigned_by_name=db_activity.assigned_by_name,
                activity_date=db_activity.activity_date,
                notes=db_activity.notes,
                data=db_activity.data,
                orig_id=db_activity.id,
                modified_by=await self.utils.subject_id,
            )
            session.add(history)
            await session.commit()

            await InvalidateSummaryHook().evaluate(db_activity.assigned_to_id)

            await self.audit_log(
                db_activity.id,
                "activity",
                "update",
                before,
                ActivityModel.model_validate(db_activity),
            )

        return True

    async def delete(self, id: str) -> bool:
        await self.utils.check_feature("activity_management")
        writable_registrations = await self.utils.writable_registrations

        stmt = (
            select(Activity)
            .where(Activity.id == id)
            .where(
                or_(
                    Activity.assigned_to_id.in_(writable_registrations),
                    Activity.assigned_by_id.in_(writable_registrations),
                )
            )
        )
        async with self.session() as session:
            db_activity = await session.scalar(stmt)
            if not db_activity:
                return False

            before = ActivityModel.model_validate(db_activity)

            await session.delete(db_activity)

            history = ActivityHistory(
                activity_type_id=db_activity.activity_type_id,
                assigned_to_id=db_activity.assigned_to_id,
                assigned_by_id=db_activity.assigned_by_id,
                assigned_by_name=db_activity.assigned_by_name,
                activity_date=db_activity.activity_date,
                notes=db_activity.notes,
                data=db_activity.data,
                orig_id=db_activity.id,
                modified_by=await self.utils.subject_id,
                modified_reason="deleted",
            )
            session.add(history)
            await session.commit()

            await InvalidateSummaryHook().evaluate(db_activity.assigned_to_id)

            await self.audit_log(db_activity.id, "activity", "delete", before, None)

        return True

    async def list(self, query: ActivityQueryModel) -> list[ActivityModel]:
        readable_registrations = await self.utils.readable_registrations

        stmt = (
            select(Activity)
            .where(Activity.assigned_to_id.in_(readable_registrations))
            .where(Activity.assigned_by_id.in_(readable_registrations))
            .offset(query.start)
        )
        if query.limit > 0:
            stmt = stmt.limit(query.limit)
        if query.registration_ids:
            stmt = stmt.where(Activity.assigned_to_id.in_(query.registration_ids))

        async with self.session() as session:
            results = await session.scalars(stmt)
            models = [ActivityModel.model_validate(r) for r in results]
            await self.audit_log([model.id for model in models], "activity", "read")
            return models
