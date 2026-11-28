from collections import defaultdict

from app.db.models import Registration, Role
from app.db.repositories.base import DataModel, GenericRepository, QueryModel
from pydantic import Field
from sqlalchemy import func, select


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
