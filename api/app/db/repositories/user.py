from app.db.models import Registration, Role, User
from app.db.repositories.base import (
    DataModel,
    GenericRepository,
    QueryModel,
    no_audit,
)
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import delete, select


class RegistrationNameModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str


class UserModel(DataModel):
    proxy_role_id: str | None = Field(exclude=True)
    first_name: str
    last_name: str
    email: str | None = None
    registration_id: str


class UserQueryModel(QueryModel):
    pass


class UserRepository(GenericRepository[UserModel, UserQueryModel, User]):
    async def multi_read_from_registration(
        self, registration_ids: list[str]
    ) -> list[UserModel | None]:
        stmt = (
            select(User)
            .where(User.registration_id.in_(registration_ids))
            .where(User.registration_id.in_(await self.utils.readable_registrations))
        )

        async with self.session() as session:
            results = await session.scalars(stmt)
            outputs = {}
            for result in results:
                data = UserModel.model_validate(result)
                outputs[data.registration_id] = data

            await self.audit_log(
                [model.id for model in outputs.values()], "user", "read"
            )
            return [outputs.get(id_, None) for id_ in registration_ids]

    async def update_proxy(self, role: str) -> bool:
        own_id = await self.utils.subject_id
        if not own_id:
            return False

        async with self.session() as session:
            # Read the subject's true role features without loading the
            # registration relationship.
            features_stmt = (
                select(Role.features)
                .join(Registration, Registration.role_id == Role.id)
                .join(User, User.registration_id == Registration.id)
                .where(User.id == own_id)
            )
            features = await session.scalar(features_stmt)
            if not features or "proxy" not in features:
                return False

            stmt = select(User).where(User.id == own_id)
            own_user = await session.scalar(stmt)
            if not own_user:
                return False

            before = UserModel.model_validate(own_user)

            own_user.proxy_role_id = role
            await session.commit()

            await self.audit_log(
                own_user.id,
                "user",
                "update",
                before,
                UserModel.model_validate(own_user),
            )

        return True

    @no_audit
    async def get_id_by_email(self, email: str) -> str | None:
        """
        Gets a user ID by email address without checking authorization rules.
        Intended for login flows where a token is not yet available.
        """
        stmt = select(User.id).where(User.email == email)
        async with self.session() as session:
            return await session.scalar(stmt)

    @no_audit
    async def create(
        self,
        email: str,
        first_name: str,
        last_name: str,
        provider: str | None = None,
        avatar_uri: str | None = None,
    ) -> tuple[str, str]:
        """
        Creates a new user.
        Bypasses authorization checks, intended for login.
        :returns: user_id, registration_id
        """
        async with self.session() as session:
            stmt = select(User).where(User.email == email)
            user = await session.scalar(stmt)
            if user:
                # Update avatar if needed.
                if avatar_uri is not None:
                    user.avatar_uri = avatar_uri

                user.oauth_provider = provider

                await session.commit()

                return user.id, user.registration_id

            registration = Registration(
                role_id="user",
                data={
                    "First Name": first_name,
                    "Last Name": last_name,
                    "Email": email,
                    "Region": "Unassigned",
                },
            )
            session.add(registration)

            new_user = User(
                first_name=first_name,
                last_name=last_name,
                email=email,
                oauth_provider=provider,
                avatar_uri=avatar_uri,
                registration=registration,
            )
            session.add(new_user)
            await session.commit()

            return new_user.id, registration.id

    async def delete(self, user_id: str) -> bool:
        """
        Deletes a user account and its associated registration data.
        """
        async with self.session() as session:
            stmt = select(User).where(User.id == user_id)
            user = await session.scalar(stmt)
            if not user:
                return False

            before = UserModel.model_validate(user)

            if user.registration_id:
                await session.execute(
                    delete(Registration).where(Registration.id == user.registration_id)
                )

            # In this case, log first for internal audit queries against user data.
            await self.audit_log(user_id, "user", "delete", before)

            await session.delete(user)
            await session.commit()

        return True
