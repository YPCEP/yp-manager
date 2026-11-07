import typing
from collections import defaultdict

from app.db.models import (
    Group,
    GroupHistory,
    GroupLeaderLink,
    GroupMemberLink,
    Registration,
)
from app.db.repositories.base import DataModel, GenericRepository, QueryModel
from sqlalchemy import select
from sqlalchemy.orm import selectinload


class GroupModel(DataModel):
    name: str
    registrations_open: bool


class GroupQueryModel(QueryModel):
    open_only: bool = False
    name: str | None = None


class GroupRepository(GenericRepository[GroupModel, GroupQueryModel, Group]):
    async def list(self, query: GroupQueryModel) -> list[GroupModel]:
        stmt = select(Group).offset(query.start)

        if query.open_only:
            stmt = stmt.where(Group.registrations_open)

        if query.name:
            stmt = stmt.where(Group.name == query.name)

        if query.limit > 0:
            stmt = stmt.limit(query.limit)

        async with self.session() as session:
            groups = await session.scalars(stmt)
            return [GroupModel.model_validate(u) for u in groups]

    async def list_by_registrations(
        self, registration_ids: typing.List[str]
    ) -> typing.List[typing.List[GroupModel]]:
        stmt = (
            select(Registration)
            .options(selectinload(Registration.groups))
            .where(Registration.id.in_(registration_ids))
            .where(Registration.id.in_(await self.utils.readable_registrations))
        )

        groups = defaultdict(list)

        async with self.session() as session:
            results = await session.scalars(stmt)

        for registration in results:
            groups[registration.id] = [
                GroupModel.model_validate(g) for g in registration.groups
            ]

        return [groups[id_] for id_ in registration_ids]

    async def leaders(self, id: str) -> typing.List[str]:
        """
        Get the registration ids of the leaders of this group,
        authorized for the current subject.
        """

        stmt = (
            select(Registration.id)
            .join(GroupLeaderLink, GroupLeaderLink.leader_id == Registration.id)
            .where(GroupLeaderLink.group_id == id)
            .distinct(Registration.id)
        )

        stmt = stmt.where(Registration.id.in_(await self.utils.readable_registrations))

        async with self.session() as session:
            registration_ids = await session.scalars(stmt)
            return list(registration_ids)

    async def members(self, id: str) -> typing.List[str]:
        """
        Get the registration ids of the members of this group,
        authorized for the current subject.
        """

        stmt = (
            select(Registration.id)
            .join(GroupMemberLink, GroupMemberLink.member_id == Registration.id)
            .where(GroupMemberLink.group_id == id)
            .distinct(Registration.id)
        )

        stmt = stmt.where(Registration.id.in_(await self.utils.readable_registrations))
        async with self.session() as session:
            registration_ids = await session.scalars(stmt)
            return list(registration_ids)

    async def create(self, name: str, leaders: typing.List[str] | None = None) -> str:
        await self.utils.check_feature("group_config")

        async with self.session() as session:
            db_group = Group(name=name)
            session.add(db_group)

            await session.commit()
            await session.refresh(db_group)

            if leaders is not None:
                db_group.leaders.clear()
                for leader_id in leaders:
                    writable_registrations = await self.utils.writable_registrations
                    stmt = (
                        select(Registration)
                        .where(Registration.id == leader_id)
                        .where(Registration.id.in_(writable_registrations))
                    )
                    leader = await session.scalar(stmt)
                    if not leader:
                        continue

                    db_group.leaders.append(leader)

            await session.commit()
            return db_group.id

    async def update(
        self,
        id: str,
        name: str | None = None,
        leaders: typing.List[str] | None = None,
        registrations_open: bool | None = None,
    ) -> bool:
        await self.utils.check_feature("group_config")

        stmt = (
            select(Group)
            .options(
                selectinload(Group.leaders),
            )
            .where(Group.id == id)
        )
        async with self.session() as session:
            db_group = await session.scalar(stmt)
            if not db_group:
                return False

            if name:
                db_group.name = name

            if leaders is not None:
                db_group.leaders.clear()
                for leader_id in list(set(leaders)):
                    writable_registrations = await self.utils.writable_registrations
                    stmt = (
                        select(Registration)
                        .where(Registration.id == leader_id)
                        .where(Registration.id.in_(writable_registrations))
                    )
                    leader = await session.scalar(stmt)
                    if not leader:
                        continue

                    db_group.leaders.append(leader)

            if registrations_open is not None:
                db_group.registrations_open = registrations_open

            history = GroupHistory(
                name=db_group.name,
                orig_id=db_group.id,
                modified_by=await self.utils.subject_id,
            )
            session.add(history)

            await session.commit()

        return True

    async def delete(self, id: str) -> bool:
        await self.utils.check_feature("group_config")

        stmt = select(Group).where(Group.id == id)
        async with self.session() as session:
            db_group = await session.scalar(stmt)
            if not db_group:
                return False

            await session.delete(db_group)

            history = GroupHistory(
                name=db_group.name,
                orig_id=db_group.id,
                modified_by=await self.utils.subject_id,
                modified_reason="deleted",
            )
            session.add(history)

            await session.commit()

        return True
