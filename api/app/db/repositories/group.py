import typing
from collections import defaultdict

from app.db.models import (
    Group,
    GroupHistory,
    GroupLeaderLink,
    GroupMemberLink,
    Registration,
)
from app.db.repositories.base import (
    DataModel,
    GenericRepository,
    QueryModel,
    no_audit,
)
from sqlalchemy import delete, select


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
            models = [GroupModel.model_validate(u) for u in groups]
            await self.audit_log([model.id for model in models], "group", "read")
            return models

    async def list_by_registrations(
        self, registration_ids: typing.List[str]
    ) -> typing.List[typing.List[GroupModel]]:
        """
        Get the groups each registration is a member of, authorized for the
        current subject. Returns a list parallel to `registration_ids`.
        """
        stmt = (
            select(GroupMemberLink.member_id, Group)
            .join(Group, Group.id == GroupMemberLink.group_id)
            .where(GroupMemberLink.member_id.in_(registration_ids))
            .where(
                GroupMemberLink.member_id.in_(await self.utils.readable_registrations)
            )
        )

        groups = defaultdict(list)

        async with self.session() as session:
            results = (await session.execute(stmt)).all()

        for member_id, group in results:
            groups[member_id].append(GroupModel.model_validate(group))

        await self.audit_log(
            [model.id for items in groups.values() for model in items],
            "group",
            "read",
        )

        return [groups[id_] for id_ in registration_ids]

    @no_audit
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

    @no_audit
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
                for leader_id in sorted(set(leaders)):
                    writable_registrations = await self.utils.writable_registrations
                    stmt = (
                        select(Registration.id)
                        .where(Registration.id == leader_id)
                        .where(Registration.id.in_(writable_registrations))
                    )
                    leader = await session.scalar(stmt)
                    if not leader:
                        continue

                    session.add(
                        GroupLeaderLink(group_id=db_group.id, leader_id=leader_id)
                    )

            await session.commit()
            await session.refresh(db_group)

            await self.audit_log(
                db_group.id,
                "group",
                "create",
                None,
                GroupModel.model_validate(db_group),
            )
            return db_group.id

    async def update(
        self,
        id: str,
        name: str | None = None,
        leaders: typing.List[str] | None = None,
        registrations_open: bool | None = None,
    ) -> bool:
        await self.utils.check_feature("group_config")

        stmt = select(Group).where(Group.id == id)
        async with self.session() as session:
            db_group = await session.scalar(stmt)
            if not db_group:
                return False

            before = GroupModel.model_validate(db_group)

            if name:
                db_group.name = name

            if leaders is not None:
                await session.execute(
                    delete(GroupLeaderLink).where(GroupLeaderLink.group_id == id)
                )
                for leader_id in sorted(set(leaders)):
                    writable_registrations = await self.utils.writable_registrations
                    stmt = (
                        select(Registration.id)
                        .where(Registration.id == leader_id)
                        .where(Registration.id.in_(writable_registrations))
                    )
                    leader = await session.scalar(stmt)
                    if not leader:
                        continue

                    session.add(GroupLeaderLink(group_id=id, leader_id=leader_id))

            if registrations_open is not None:
                db_group.registrations_open = registrations_open

            history = GroupHistory(
                name=db_group.name,
                orig_id=db_group.id,
                modified_by=await self.utils.subject_id,
            )
            session.add(history)

            await session.commit()

            await self.audit_log(
                db_group.id,
                "group",
                "update",
                before,
                GroupModel.model_validate(db_group),
            )

        return True

    async def delete(self, id: str) -> bool:
        await self.utils.check_feature("group_config")

        stmt = select(Group).where(Group.id == id)
        async with self.session() as session:
            db_group = await session.scalar(stmt)
            if not db_group:
                return False

            before = GroupModel.model_validate(db_group)

            await session.delete(db_group)

            history = GroupHistory(
                name=db_group.name,
                orig_id=db_group.id,
                modified_by=await self.utils.subject_id,
                modified_reason="deleted",
            )
            session.add(history)

            await session.commit()

            await self.audit_log(db_group.id, "group", "delete", before)

        return True
