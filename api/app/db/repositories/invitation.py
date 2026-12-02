from datetime import UTC, datetime

from app.db.models import Assignment, Invitation, Registration, Role, User
from app.db.repositories.base import (
    DataModel,
    GenericRepository,
    QueryModel,
    no_audit,
)
from app.db.repositories.user import UserRepository
from app.exceptions import ForbiddenError, NotFoundError, UnauthorizedError
from app.hooks.invalidate_ai_summary import InvalidateSummaryHook
from app.services.auth.authorization import AuthorizationService
from sqlalchemy import delete, select


class PendingInvitationUpdateModel(DataModel):
    email: str
    first_name: str
    last_name: str
    role: str
    registration_id: str
    inviter_id: str
    token: str


class PendingInvitationModel(PendingInvitationUpdateModel):
    expiration: datetime


class PendingInvitationQueryModel(QueryModel):
    registration_id: str


class PendingInvitationRepository(
    GenericRepository[PendingInvitationModel, PendingInvitationQueryModel, Invitation]
):
    async def list(
        self, query: PendingInvitationQueryModel
    ) -> list[PendingInvitationModel]:
        stmt = (
            select(Invitation)
            .where(Invitation.registration_id == query.registration_id)
            .where(Invitation.status == "pending")
            .where(
                Invitation.registration_id.in_(await self.utils.readable_registrations)
            )
            .offset(query.start)
        )
        if query.limit > 0:
            stmt = stmt.limit(query.limit)

        async with self.session() as session:
            results = await session.scalars(stmt)
            models = [PendingInvitationModel.model_validate(r) for r in results]
            await self.audit_log(
                [model.id for model in models], "pendinginvitation", "read"
            )
            return models

    async def delete(self, id: str) -> bool:
        writable_registrations = await self.utils.writable_registrations

        stmt = (
            select(Invitation)
            .where(Invitation.id == id)
            .where(Invitation.registration_id.in_(writable_registrations))
        )
        async with self.session() as session:
            db_invitation = await session.scalar(stmt)
            if not db_invitation:
                return False

            if db_invitation.expiration >= datetime.now(UTC):
                return False

            before = PendingInvitationModel.model_validate(db_invitation)

            await session.delete(db_invitation)
            await session.commit()

            await InvalidateSummaryHook().evaluate(db_invitation.registration_id)

            await self.audit_log(
                db_invitation.id, "pendinginvitation", "delete", before
            )

        return True

    async def create(self, model: PendingInvitationModel):
        own_id = await self.utils.subject_id

        async with self.session() as session:
            writable_roles = await session.scalars(
                AuthorizationService().accessible_roles(own_id, "write")
            )
            features = await session.scalars(
                AuthorizationService().accessible_features(own_id)
            )

            writable_registrations = AuthorizationService().accessible_registrations(
                own_id, "write"
            )

            if model.role not in writable_roles:
                raise ForbiddenError("You cannot invite someone to have that role.")

            if "invite_assignment" not in features:
                raise ForbiddenError("Forbidden")

            stmt = select(User).where(User.email == model.email)
            user = await session.scalar(stmt)
            if user is not None:
                raise UnauthorizedError("A user already exists with that email.")

            stmt = (
                select(Registration)
                .where(Registration.id == model.registration_id)
                .where(Registration.id.in_(writable_registrations))
            )
            registration = await session.scalar(stmt)
            if not registration:
                raise NotFoundError("Registration not accessible")

            stmt = select(Role).where(Role.id == model.role)
            role = await session.scalar(stmt)
            if not role:
                raise NotFoundError("Role does not exist")
            if "assignment_target" not in role.flags:
                raise ForbiddenError("Role cannot be assigned")

            stmt = delete(Invitation).where(
                Invitation.email == model.email,
                Invitation.registration_id == model.registration_id,
                Invitation.status == "pending",
            )
            await session.execute(stmt)

            invitation_db = Invitation(
                email=model.email,
                first_name=model.first_name,
                last_name=model.last_name,
                inviter_id=model.inviter_id,
                registration_id=model.registration_id,
                role=model.role,
                status="pending",
                token=model.token,
                expiration=model.expiration,
            )
            session.add(invitation_db)
            await session.commit()
            await session.refresh(invitation_db)

            await self.audit_log(
                invitation_db.id,
                "pendinginvitation",
                "create",
                None,
                PendingInvitationModel.model_validate(invitation_db),
            )

            return invitation_db.id

    @no_audit
    async def accept(self, model: PendingInvitationUpdateModel):
        async with self.session() as session:
            stmt = select(User).where(User.email == model.email)
            user = await session.scalar(stmt)
            if user is not None:
                raise UnauthorizedError("User already created from invitation.")

            new_user_id, new_registration_id = await UserRepository().create(
                email=model.email,
                first_name=model.first_name,
                last_name=model.last_name,
            )

            assignment = Assignment(
                assigner_id=model.inviter_id,
                parent_id=new_registration_id,
                child_id=model.registration_id,
            )
            session.add(assignment)

            stmt = select(Invitation).where(Invitation.token == model.token)
            invitation_db = await session.scalar(stmt)
            if invitation_db:
                invitation_db.status = "accepted"

            await session.commit()
