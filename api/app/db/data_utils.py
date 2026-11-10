import jwt
from app.config import settings
from app.db.models import Registration, User
from app.exceptions import ForbiddenError, UnauthorizedError
from app.services.auth.authorization import AuthorizationService, SqlExpression
from app.shared.db import DBCore
from sqlalchemy import select


class DataUtils(DBCore):
    token: str
    _subject_id: str | None = None
    _subject_role: str | None = None
    _subject_true_role: str | None = None
    _model = AuthorizationService()

    def __init__(self, token: str):
        super().__init__()
        self.token = token

    async def require_auth(self):
        """
        Check if the authentication session is valid.
        :raises UnauthorizedError: If authentication fails.
        """

        # Query the subject id and ignore output.
        # This throws UnauthorizedError if the token is invalid.
        await self.subject_id

    @property
    async def subject_id(self) -> str:
        """
        Get the current user's ID.
        """
        if not self._subject_id:
            if self.token is None:
                raise UnauthorizedError("Missing authentication token")

            try:
                data = jwt.decode(
                    self.token, key=settings.session_key, algorithms=["HS256"]
                )
                user_id = data.get("user_id")
                if user_id is None:
                    raise UnauthorizedError("Invalid authentication token")

                self._subject_id = user_id

            except jwt.exceptions.PyJWTError:
                raise UnauthorizedError("Invalid authentication token")

        return self._subject_id

    @property
    async def subject_role(self) -> str:
        """
        Get the current user's role. If the user has a proxy role, it will be returned instead.
        """

        if not self._subject_role:
            async with self.session() as db_session:
                stmt = (
                    select(User.proxy_role_id, Registration.role_id)
                    .join(Registration, Registration.id == User.registration_id)
                    .where(User.id == await self.subject_id)
                )
                row = (await db_session.execute(stmt)).first()
                self._subject_role = row.proxy_role_id or row.role_id

        return self._subject_role

    @property
    async def subject_true_role(self) -> str:
        """
        Get the current user's role. The proxy role is ignored.
        """

        if not self._subject_true_role:
            async with self.session() as db_session:
                stmt = (
                    select(Registration.role_id)
                    .join(User, User.registration_id == Registration.id)
                    .where(User.id == await self.subject_id)
                )
                self._subject_true_role = await db_session.scalar(stmt)

        return self._subject_true_role

    @property
    async def readable_registrations(self) -> SqlExpression:
        """Registration IDs readable from the current user."""
        return self._model.accessible_registrations(await self.subject_id, "read")

    @property
    async def writable_registrations(self) -> SqlExpression:
        """Registration IDs writable from the current user."""
        return self._model.accessible_registrations(await self.subject_id, "write")

    @property
    async def readable_roles(self) -> str:
        """Role IDs readable from the current user."""
        async with self.session() as session:
            return await session.scalars(
                self._model.accessible_roles(await self.subject_id, "read")
            )

    @property
    async def writable_roles(self) -> str:
        """Role IDs writable from the current user."""
        async with self.session() as session:
            return await session.scalars(
                self._model.accessible_roles(await self.subject_id, "write")
            )

    @property
    async def accessible_groups(self) -> str:
        """Groups IDs accessible from the current user."""
        async with self.session() as session:
            return await session.scalars(
                self._model.accessible_groups(await self.subject_id)
            )

    @property
    async def features(self) -> SqlExpression:
        """Features accessible by the current user."""
        return self._model.accessible_features(await self.subject_id)

    async def check_feature(self, feature_id: str, error_on_fail=True) -> bool:
        """
        Utility to check if the user has a feature.
        :param feature_id: Feature to check
        :param error_on_fail: If True, raise an exception if an error occurs. Otherwise, return a boolean.
        """
        async with self.session() as session:
            features = await session.scalars(await self.features)

        if feature_id not in features:
            if error_on_fail:
                raise ForbiddenError("Forbidden")
            return False

        return True
