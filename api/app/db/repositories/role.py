import re
from collections import defaultdict

from app.db.models import (
    ActivityType,
    Invitation,
    MatchCache,
    Registration,
    RegistrationHistory,
    Role,
    User,
)
from app.db.repositories.base import (
    DataModel,
    GenericRepository,
    QueryModel,
    no_audit,
)
from app.exceptions import BadRequestError, ConflictError, ForbiddenError, NotFoundError
from pydantic import Field
from sqlalchemy import func, or_, select, update


class RoleModel(DataModel):
    name: str
    flags: list[str]

    # Safety flags are read-only through the API and only changed in the database.
    protected: bool = False
    locked: bool = False

    # Aliases for private gql fields.
    can_read_ids: list[str] = Field(serialization_alias="can_read_ids_intern")
    can_write_ids: list[str] = Field(serialization_alias="can_write_ids_intern")
    features: list[str] = Field(serialization_alias="features_intern")
    match_roles: list[str] = Field(serialization_alias="match_roles_intern")


class RoleQueryModel(QueryModel):
    pass


class RoleRepository(GenericRepository[RoleModel, RoleQueryModel, Role]):
    @no_audit
    async def count(self, ids: list[str]) -> list[int]:
        """
        Count the number of roles matching the given IDs.
        :param ids: IDs of roles to count.
        """
        stmt = (
            select(Registration.role_id, func.count(Registration.id))
            .where(Registration.status != "pending")
            .where(Registration.status != "rejected")
            .where(Registration.role_id.in_(ids))
            .where(Registration.id.in_(await self.utils.readable_registrations))
            .group_by(Registration.role_id)
        )

        counts = defaultdict(int)
        async with self.session() as session:
            results = (await session.execute(stmt)).fetchall()
            for role_id, count in results:
                counts[role_id] = count

        return [counts[id_] for id_ in ids]

    async def create(
        self,
        name: str | None,
        flags: list[str] | None = None,
        can_read_ids: list[str] | None = None,
        can_write_ids: list[str] | None = None,
        features: list[str] | None = None,
        match_roles: list[str] | None = None,
    ) -> str:
        """Create a new role. Returns its ID."""
        await self.utils.check_feature("role_config")

        if not name:
            raise BadRequestError("A role name is required.")

        new_id = name.replace(" ", "-")
        new_id = re.sub(r"[^a-zA-Z0-9\-_]", "", new_id)
        if new_id == "":
            raise BadRequestError("Role name has no valid characters to create ID.")
        new_id = new_id.lower()

        async with self.session() as session:
            existing = await session.scalar(
                select(Role.id).where(or_(Role.name == name, Role.id == new_id))
            )
            if existing:
                raise ConflictError("A role with this name or ID already exists.")

            db_role = Role(
                id=new_id,
                name=name,
                flags=flags or [],
                can_read_ids=can_read_ids or [],
                can_write_ids=can_write_ids or [],
                features=features or [],
                match_roles=match_roles or [],
            )
            session.add(db_role)
            await session.commit()
            await session.refresh(db_role)

            await self.audit_log(
                db_role.id,
                "role",
                "create",
                None,
                RoleModel.model_validate(db_role),
            )

            return db_role.id

    async def update(
        self,
        id: str,
        name: str | None = None,
        flags: list[str] | None = None,
        can_read_ids: list[str] | None = None,
        can_write_ids: list[str] | None = None,
        features: list[str] | None = None,
        match_roles: list[str] | None = None,
    ) -> bool:
        """Modify an existing role. Returns whether a row was changed."""
        await self.utils.check_feature("role_config")

        async with self.session() as session:
            db_role = await session.scalar(select(Role).where(Role.id == id))
            if not db_role:
                raise NotFoundError("Role not found.")

            # Locked roles are completely immutable.
            if db_role.locked:
                raise ForbiddenError("This role is locked and cannot be changed.")

            before = RoleModel.model_validate(db_role)

            if name is not None and name != db_role.name:
                if not name:
                    raise BadRequestError("A role name is required.")

                existing = await session.scalar(
                    select(Role.id).where(Role.name == name, Role.id != id)
                )
                if existing:
                    raise ConflictError("A role with this name already exists.")

                db_role.name = name

            if flags is not None:
                db_role.flags = flags

            if can_read_ids is not None:
                db_role.can_read_ids = can_read_ids

            if can_write_ids is not None:
                db_role.can_write_ids = can_write_ids

            if features is not None:
                db_role.features = features

            if match_roles is not None:
                db_role.match_roles = match_roles

            await session.commit()

            await self.audit_log(
                id,
                "role",
                "update",
                before,
                RoleModel.model_validate(db_role),
            )
            return True

    async def delete(self, id: str) -> bool:
        """Delete a role that is not in use. Returns whether a row was deleted."""
        await self.utils.check_feature("role_config")

        async with self.session() as session:
            db_role = await session.scalar(select(Role).where(Role.id == id))
            if not db_role:
                raise NotFoundError("Role not found.")

            # Protected and locked roles can never be removed.
            if db_role.protected or db_role.locked:
                raise ForbiddenError("This role cannot be deleted.")

            if await self._in_use(session, id):
                raise ConflictError(
                    "This role is in use. Migrate its registrations to another role first."
                )

            before = RoleModel.model_validate(db_role)

            await session.delete(db_role)
            await session.commit()

            await self.audit_log(id, "role", "delete", before)
            return True

    async def merge(self, source_id: str, target_id: str) -> bool:
        """
        Move everything referencing the source role over to the target role.
        This lets an in-use role be deleted afterwards.
        """
        await self.utils.check_feature("role_config")

        if source_id == target_id:
            raise ConflictError("A role cannot be merged into itself.")

        async with self.session() as session:
            source = await session.scalar(select(Role).where(Role.id == source_id))
            target = await session.scalar(select(Role).where(Role.id == target_id))
            if not source or not target:
                raise NotFoundError("Role not found.")

            if source.locked:
                raise ForbiddenError("This role is locked and cannot be merged.")

            # Users must not be able to change their own role, to prevent lockout.
            if source_id == await self.utils.subject_true_role:
                raise ForbiddenError("You cannot change your own role.")

            # Re-point everything that references the removed role.
            await session.execute(
                update(Registration)
                .where(Registration.role_id == source_id)
                .values(role_id=target_id)
            )
            await session.execute(
                update(RegistrationHistory)
                .where(RegistrationHistory.role_id == source_id)
                .values(role_id=target_id)
            )
            await session.execute(
                update(MatchCache)
                .where(MatchCache.role == source_id)
                .values(role=target_id)
            )
            await session.execute(
                update(Invitation)
                .where(Invitation.role == source_id)
                .values(role=target_id)
            )
            await session.execute(
                update(User)
                .where(User.proxy_role_id == source_id)
                .values(proxy_role_id=target_id)
            )

            # Rewrite references held inside arrays.
            await session.execute(
                update(Role)
                .where(Role.can_read_ids.any(source_id))
                .values(
                    can_read_ids=func.array_replace(
                        Role.can_read_ids, source_id, target_id
                    )
                )
            )
            await session.execute(
                update(Role)
                .where(Role.can_write_ids.any(source_id))
                .values(
                    can_write_ids=func.array_replace(
                        Role.can_write_ids, source_id, target_id
                    )
                )
            )
            await session.execute(
                update(Role)
                .where(Role.match_roles.any(source_id))
                .values(
                    match_roles=func.array_replace(
                        Role.match_roles, source_id, target_id
                    )
                )
            )
            await session.execute(
                update(ActivityType)
                .where(ActivityType.required_role_ids.any(source_id))
                .values(
                    required_role_ids=func.array_replace(
                        ActivityType.required_role_ids, source_id, target_id
                    )
                )
            )

            await session.commit()

            await self.audit_log(source_id, "role", "merge")
            return True

    async def _in_use(self, session, id: str) -> bool:
        """Check whether any record still references the role."""
        registration = await session.scalar(
            select(Registration.id).where(Registration.role_id == id).limit(1)
        )
        if registration:
            return True

        history = await session.scalar(
            select(RegistrationHistory.id)
            .where(RegistrationHistory.role_id == id)
            .limit(1)
        )
        if history:
            return True

        match = await session.scalar(
            select(MatchCache.id).where(MatchCache.role == id).limit(1)
        )
        if match:
            return True

        invitation = await session.scalar(
            select(Invitation.id).where(Invitation.role == id).limit(1)
        )
        return invitation is not None
