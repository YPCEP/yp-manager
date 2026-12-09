import re
from datetime import UTC, datetime
from typing import Any, List

from app.db.models import (
    Assignment,
    Comment,
    CommentSubscription,
    Group,
    GroupMemberLink,
    Preferences,
    Registration,
    RegistrationHistory,
    Role,
    User,
)
from app.db.repositories.base import DataModel, GenericRepository, QueryModel, no_audit
from app.db.search import build_registration_search_terms
from app.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.hooks.data_change import RegDataChangeHook
from app.hooks.invalidate_ai_summary import InvalidateSummaryHook
from pydantic import BaseModel
from sqlalchemy import String, and_, delete, desc, func, null, or_, select


class RegistrationModel(DataModel):
    role_id: str
    status: str
    data: Any
    created_date: datetime
    modified_date: datetime
    summary: str | dict | None = None
    summary_concise: str | dict | None = None
    hints: Any | None
    next_steps: str | None = None


class RegistrationNameSearchModel(BaseModel):
    id: str
    first_name: str
    last_name: str


class RegistrationQueryModel(QueryModel):
    roles: list[str] | None = None
    status: str | None = None
    groups: str | list[str] | None = None
    search_term: str | None = None
    only_assigned: bool = False
    unassigned: bool = False
    only_with_files: bool = False
    allows_ai: bool = False
    data_key: str | None = None
    data_values: list[str] | None = None
    fuzzy_key: str | None = None
    fuzzy_value: str | None = None


class RegistrationSubscriberModel(BaseModel):
    id: str
    email: str | None


class RegistrationUpdateModel(BaseModel):
    id: str
    data: dict | None = None
    status: str | None = None
    group: str | None = None
    summary: Any | None = None
    summary_concise: Any | None = None
    hints: Any | None = None
    next_steps: str | None = None
    reminder_date: datetime | None = None
    role: str | None = None


class RegistrationRepository(
    GenericRepository[RegistrationModel, RegistrationQueryModel, Registration]
):
    @no_audit
    async def get_subscribers(
        self, registration_id: str
    ) -> list[RegistrationSubscriberModel]:
        stmt = (
            select(CommentSubscription.subscriber_id, User.email)
            .join(User, User.id == CommentSubscription.subscriber_id)
            .where(CommentSubscription.registration_id == registration_id)
        )
        async with self.session() as session:
            rows = (await session.execute(stmt)).all()
            return [
                RegistrationSubscriberModel(id=subscriber_id, email=email)
                for subscriber_id, email in rows
            ]

    async def read(self, id: str) -> RegistrationModel | None:
        """Read a registration, authorized for the current subject."""
        stmt = (
            select(Registration)
            .where(Registration.id == id)
            .where(Registration.id.in_(await self.utils.readable_registrations))
        )

        async with self.session() as session:
            result = await session.scalar(stmt)
            if result:
                await self.audit_log(id, "registration", "read")
                return RegistrationModel.model_validate(result)
            return None

    @no_audit
    async def read_system(self, id: str) -> RegistrationModel | None:
        """
        Read a registration without authorization checks.
        Only for system-level calls, like background jobs and hooks.
        """
        stmt = select(Registration).where(Registration.id == id)

        async with self.session() as session:
            result = await session.scalar(stmt)
            if result:
                return RegistrationModel.model_validate(result)
            return None

    @no_audit
    async def read_by_email(self, email: str) -> RegistrationModel | None:
        """
        Gets a registration by email. System level, no auth check.
        """
        stmt = select(Registration).where(Registration.data["Email"].astext == email)
        async with self.session() as session:
            result = await session.scalar(stmt)
            if result:
                return RegistrationModel.model_validate(result)
            return None

    @no_audit
    async def create(
        self, role_id: str, data: dict, group_id: str | None, status: str
    ) -> str:
        """
        Creates a new registration. System level.
        Adds to group if provided, adds files, runs data change hook.
        """

        async with self.session() as session:
            registration = Registration(
                role_id=role_id,
                data=data,
                status=status,
                reminder_date=None,
            )
            session.add(registration)

            if group_id:
                # Link the group through the join table instead of mutating a
                # relationship collection.
                db_group_id = await session.scalar(
                    select(Group.id).where(Group.id == group_id)
                )
                if db_group_id:
                    await session.flush()
                    session.add(
                        GroupMemberLink(group_id=db_group_id, member_id=registration.id)
                    )

            await session.commit()

        # Run hook
        await RegDataChangeHook().evaluate(registration.id)
        return registration.id

    async def create_represented(
        self, role_id: str, data: dict, group_id: str | None
    ) -> str:
        """
        Create a registration on behalf of someone else.
        """

        await self.utils.check_feature("create_registration")
        writable_roles = await self.utils.writable_roles
        accessible_groups = await self.utils.accessible_groups

        if role_id not in writable_roles:
            raise ForbiddenError("Forbidden")

        if group_id and group_id not in accessible_groups:
            if not self.utils.check_feature("allgroups", error_on_fail=False):
                raise ForbiddenError("Forbidden")

        registration_id = await self.create(role_id, data, group_id, "underway")

        await RegDataChangeHook().evaluate(registration_id)
        await self.audit_log(registration_id, "registration", "create")
        return registration_id

    async def create_from_data(
        self, role_id: str, data: dict, error_on_duplicate: bool = True
    ) -> str:
        await self.utils.check_feature("create_registration")
        writable_roles = await self.utils.writable_roles

        async with self.session() as session:
            if role_id not in writable_roles:
                raise ForbiddenError("Forbidden")

            stmt = select(Registration).where(
                Registration.data["Email"].astext == data.get("Email")
            )
            existing = await session.scalar(stmt)
            if existing and error_on_duplicate:
                raise ConflictError("Registration with this email already exists")

            registration = Registration(
                status="underway",
                role_id=role_id,
                data=data,
                reminder_date=None,
                groups=[],
            )
            session.add(registration)
            await session.commit()
            await session.refresh(registration)

        await RegDataChangeHook().evaluate(registration.id)
        await self.audit_log(
            registration.id,
            "registration",
            "create",
            None,
            RegistrationModel.model_validate(registration),
        )
        return registration.id

    async def multi_read(self, ids: list[str]) -> list[RegistrationModel | None]:
        """Read multiple registrations, authorized for the current subject."""
        stmt = (
            select(Registration)
            .where(Registration.id.in_(ids))
            .where(Registration.id.in_(await self.utils.readable_registrations))
        )

        async with self.session() as session:
            results = await session.scalars(stmt)

            outputs = {}

            for result in results:
                data = RegistrationModel.model_validate(result)
                outputs[data.id] = data

            await self.audit_log(list(outputs.keys()), "registration", "read")
            return [outputs.get(id_) for id_ in ids]

    @no_audit
    async def multi_read_system(self, ids: list[str]) -> list[RegistrationModel | None]:
        """
        Read multiple registrations without authorization checks.
        Only for system-level calls, like background jobs and hooks.
        """
        stmt = select(Registration).where(Registration.id.in_(ids))

        async with self.session() as session:
            results = await session.scalars(stmt)

            outputs = {}

            for result in results:
                data = RegistrationModel.model_validate(result)
                outputs[data.id] = data

            return [outputs.get(id_) for id_ in ids]

    async def list(self, query: RegistrationQueryModel) -> list[RegistrationModel]:
        stmt = (
            select(Registration)
            .where(Registration.id.in_(await self.utils.readable_registrations))
            .offset(query.start)
        )

        if query.status:
            stmt = stmt.where(Registration.status == query.status)
        else:
            stmt = stmt.where(Registration.status != "pending").where(
                Registration.status != "rejected"
            )

        if query.groups is not None:
            if isinstance(query.groups, str):
                query.groups = [query.groups]
            stmt = stmt.where(Registration.groups.any(Group.id.in_(query.groups)))

        if query.roles:
            stmt = stmt.where(Registration.role_id.in_(query.roles))

        if query.data_key:
            if query.data_values:
                stmt = stmt.where(
                    Registration.data[query.data_key].astext.in_(query.data_values)
                )

        if query.fuzzy_key and query.fuzzy_value:
            stmt = stmt.where(
                Registration.data[query.fuzzy_key].astext.op("%>")(query.fuzzy_value)
            )

        async with self.session() as session:
            if query.search_term:
                # Construct tsvector query.
                combined_query, _ = build_registration_search_terms(query.search_term)

                tsquery = func.to_tsquery("english", combined_query)
                tsvector = func.to_tsvector("english", Registration.data.cast(String))

                stmt = stmt.where(
                    or_(
                        tsvector.op("@@")(tsquery),
                        Registration.data.cast(String).op("%>")(query.search_term),
                        Registration.comments.any(
                            Comment.content.ilike(f"%{query.search_term}%")
                        ),
                    )
                ).order_by(desc(func.ts_rank(tsvector, tsquery)))
            else:
                stmt = stmt.order_by(Registration.created_date.desc())

            # Optional limit to users without assignments.
            if query.unassigned:
                stmt = stmt.where(
                    and_(
                        ~Registration.assignments.any(),
                        ~Registration.led_assignments.any(),
                    )
                )

            # Optional limit to users directly assigned to the current user.
            if query.only_assigned:
                assigned_registrations = (
                    select(Assignment.child_id)
                    .join(User, User.registration_id == Assignment.parent_id)
                    .where(User.id == await self.utils.subject_id)
                )
                stmt = stmt.where(Registration.id.in_(assigned_registrations))

            # Optional limit to registrations with attached files.
            if query.only_with_files:
                stmt = stmt.where(Registration.files.any())

            if query.allows_ai:
                stmt = stmt.where(
                    ~Registration.user.has(
                        User.preferences.has(Preferences.allow_ai.is_(False))
                    )
                )

            if query.limit > 0:
                stmt = stmt.limit(query.limit)

            registrations = await session.scalars(stmt)
            models = [RegistrationModel.model_validate(reg) for reg in registrations]
            await self.audit_log([model.id for model in models], "registration", "read")
            return models

    @no_audit
    async def has_subscriber(self, id: str, subscriber_id: str) -> bool:
        """
        Check if a certain user is a subscriber to the registration's comment's.
        """
        stmt = select(CommentSubscription).where(
            CommentSubscription.registration_id == id,
            CommentSubscription.subscriber_id == subscriber_id,
        )
        async with self.session() as session:
            subscription = await session.scalar(stmt)
            return subscription is not None

    async def update(self, data: RegistrationUpdateModel) -> bool:
        """Write changes to a registration, authorized for the current subject."""
        return await self._update(data, system=False)

    @no_audit
    async def update_system(self, data: RegistrationUpdateModel) -> bool:
        """
        Write changes to a registration without authorization checks.
        Only for system-level calls, like background jobs and hooks.
        The modification history records no author.
        """
        return await self._update(data, system=True)

    async def reassign_group(self, registration_id: str, group_id: str) -> bool:
        """
        Move a registration into the given group.

        Replaces the registration's group membership explicitly instead of
        mutating a lazily loaded relationship. The change is recorded in the
        audit log and cached match data is invalidated.
        """
        await self.utils.check_feature("allgroups")

        async with self.session() as session:
            current_group_id = await session.scalar(
                select(GroupMemberLink.group_id)
                .where(GroupMemberLink.member_id == registration_id)
                .limit(1)
            )
            db_group_id = await session.scalar(
                select(Group.id).where(Group.id == group_id)
            )

            await session.execute(
                delete(GroupMemberLink).where(
                    GroupMemberLink.member_id == registration_id
                )
            )
            if db_group_id:
                session.add(
                    GroupMemberLink(group_id=db_group_id, member_id=registration_id)
                )

            await session.commit()

        await self.audit_log(
            registration_id,
            "registration",
            "reassign_group",
            DataModel(id=current_group_id),
            DataModel(id=db_group_id),
        )
        await RegDataChangeHook().evaluate(registration_id)
        return True

    async def _update(self, data: RegistrationUpdateModel, system: bool) -> bool:
        stmt = select(Registration).where(Registration.id == data.id)

        if not system:
            writable_registrations = await self.utils.writable_registrations
            stmt = stmt.where(Registration.id.in_(writable_registrations))

        async with self.session() as session:
            db_registration = await session.scalar(stmt)
            if not db_registration:
                return False
            before = RegistrationModel.model_validate(db_registration)

            # Purge summaries now in case they are created/updated below.
            # If we don't, then updated summaries are instantly deleted.
            await InvalidateSummaryHook().evaluate(data.id)

            if data.data:
                # Validate data.
                clean_data = {}
                for k, v in data.data.items():
                    k = re.sub(r"[^\w -]", "", k)
                    clean_data[k] = v

                db_registration.data = clean_data

            if data.status:
                db_registration.status = data.status

            if data.reminder_date:
                db_registration.reminder_date = data.reminder_date

            if data.summary is not None:
                db_registration.summary = data.summary

            if data.summary_concise is not None:
                db_registration.summary_concise = data.summary_concise

            if data.hints is not None:
                db_registration.hints = data.hints

            if data.next_steps is not None:
                db_registration.next_steps = data.next_steps

            if data.role:
                # Users must not be able to change their own role, to prevent lockout.
                if data.role != db_registration.role_id:
                    own_registration_id = await session.scalar(
                        select(User.registration_id).where(
                            User.id == await self.utils.subject_id
                        )
                    )
                    if data.id == own_registration_id:
                        raise ForbiddenError("You cannot change your own role.")

                writable_roles = await self.utils.writable_roles
                if data.role in writable_roles:
                    db_registration.role_id = data.role

            await session.commit()

            if not system:
                after = RegistrationModel.model_validate(db_registration)
                await self.audit_log(
                    db_registration.id, "registration", "update", before, after
                )

        if data.group:
            await self.reassign_group(data.id, data.group)
        else:
            await RegDataChangeHook().evaluate(data.id)
        return True

    async def activate(self, id: str) -> bool:
        writable_registrations = await self.utils.writable_registrations

        stmt = (
            select(Registration)
            .where(Registration.id == id)
            .where(Registration.id.in_(writable_registrations))
        )
        async with self.session() as session:
            db_registration = await session.scalar(stmt)
            if not db_registration:
                return False

            if db_registration.status != "pending":
                return False

            before = RegistrationModel.model_validate(db_registration)

            db_registration.status = "underway"
            db_registration.reminder_date = None

            new_data = db_registration.data.copy()
            new_data.pop("Region", None)
            db_registration.data = new_data

            history = RegistrationHistory(
                status=db_registration.status,
                role_id=db_registration.role_id,
                data=db_registration.data,
                summary=db_registration.summary,
                summary_concise=db_registration.summary_concise,
                hints=db_registration.hints,
                orig_id=db_registration.id,
                modified_by=await self.utils.subject_id,
                modified_reason="activated",
            )
            session.add(history)
            await session.commit()

            data = db_registration.data
            person = User(
                first_name=data.get("First Name", "Unknown"),
                last_name=data.get("Last Name", "Unknown"),
                email=data.get("Email", "Unknown"),
                registration_id=db_registration.id,
            )
            session.add(person)
            await session.refresh(db_registration)

        await self.audit_log(
            db_registration.id,
            "registration",
            "update",
            before,
            RegistrationModel.model_validate(db_registration),
        )
        return True

    @no_audit
    async def purge_summaries(self, registration_id: str):
        stmt = select(Registration).where(Registration.id == registration_id)
        async with self.session() as session:
            registration = await session.scalar(stmt)
            if not registration:
                return

            registration.summary = None
            registration.summary_concise = None
            registration.hints = None
            registration.next_steps = None

            await session.commit()

    @no_audit
    async def regenerate_features(self, registration_id: str):
        """
        Regenerate and update search vector.
        """
        stmt = select(Registration).where(Registration.id == registration_id)
        async with self.session() as session:
            registration = await session.scalar(stmt)
            if not registration:
                raise ValueError(f"No registration found with id {registration_id}.")

            # Search text
            parts = [str(v) for v in (registration.data or {}).values()]
            search_text = " ".join(parts).replace("'", "").replace('"', "")

            registration.search_vector = func.to_tsvector("english", search_text)

            registration.modified_date = func.now()

            await session.commit()

    async def read_public(self, id: str) -> dict:
        stmt = select(Registration).where(Registration.id == id)
        async with self.session() as session:
            registration = await session.scalar(stmt)
            if not registration:
                raise NotFoundError("Registration not found")

            # Fetch the group and role names with explicit queries instead
            # of eagerly loading the relationships.
            group_stmt = (
                select(Group.name)
                .join(GroupMemberLink, GroupMemberLink.group_id == Group.id)
                .where(GroupMemberLink.member_id == id)
                .limit(1)
            )
            group_name = await session.scalar(group_stmt)

            role_stmt = (
                select(Role.name)
                .join(Registration, Registration.role_id == Role.id)
                .where(Registration.id == id)
            )
            role_name = await session.scalar(role_stmt)

            REGISTRATION_FIELD_WHITELIST = [
                "College Or Vocational School",
                "Country",
                "Degree",
                "Gender",
                "Industry",
                "Industry Work",
                "Languages Read",
                "Languages Spoken",
                "Languages Written",
                "Years Employed In Field",
                "Short Essay",
                "Work Situation",
            ]

            clean_data = {}
            clean_name = registration.data.get("First Name", "").split(" ")[0]
            clean_data["First Name"] = clean_name
            clean_data["__id"] = id

            for field in REGISTRATION_FIELD_WHITELIST:
                if field in registration.data:
                    clean_data[field] = registration.data[field]

            if group_name:
                clean_data["__Group"] = group_name

            if role_name:
                clean_data["__Role"] = role_name

            await self.audit_log(id, "registration", "read")
            return clean_data

    @no_audit
    async def allows_ai(self, id: str) -> bool:
        """
        Check if the target registration permits AI data processing.
        Returns False when the registration's owner has opted out.
        Authorization is not checked.
        """

        stmt = (
            select(Preferences.allow_ai)
            .join(User, User.id == Preferences.user_id)
            .where(User.registration_id == id)
        )
        async with self.session() as session:
            registration_exists = await session.scalar(
                select(Registration.id).where(Registration.id == id)
            )
            if not registration_exists:
                raise NotFoundError("Registration not found")

            allow_ai = await session.scalar(stmt)
            if allow_ai is False:
                return False

        return True

    @no_audit
    async def search_candidates(
        self, target_id: str, candidate_role: str, keywords: str
    ) -> List[str]:
        # Form tsvector query. Queries with no alphanumeric tokens are skipped,
        # since they would produce invalid tsquery syntax.
        if not [k for k in keywords.split() if k.isalnum()]:
            return []
        kw_query, raw_query = build_registration_search_terms(keywords)

        async with self.session() as session:
            target_exists = await session.scalar(
                select(Registration.id).where(Registration.id == target_id)
            )
            if not target_exists:
                return []

            target_group_stmt = select(GroupMemberLink.group_id).where(
                GroupMemberLink.member_id == target_id
            )
            target_group_ids = list(await session.scalars(target_group_stmt))

            stmt = (
                select(Registration.id)
                .where(Registration.id != target_id)
                .where(Registration.role_id == candidate_role)
                .where(Registration.status != "pending")
                .where(Registration.groups.any(Group.id.in_(target_group_ids)))
                .where(
                    or_(
                        Registration.search_vector.op("@@")(
                            func.to_tsquery("english", kw_query)
                        ),
                        Registration.data.cast(String).op("%>")(raw_query),
                    )
                )
                .where(
                    ~Registration.user.has(
                        User.preferences.has(Preferences.allow_ai.is_(False))
                    )
                )
                .order_by(
                    func.ts_rank(
                        Registration.search_vector,
                        func.to_tsquery("english", kw_query),
                    ).desc()
                )
                .limit(20)
            )

            candidates = (await session.scalars(stmt)).fetchall()
            return list(candidates)

    async def search_by_name(
        self, query: str, limit: int = 10
    ) -> List[RegistrationNameSearchModel]:
        stmt = (
            select(Registration.id, Registration.data)
            .where(Registration.id.in_(await self.utils.readable_registrations))
            .where(Registration.status != "pending")
            .where(Registration.status != "rejected")
        )

        if query:
            search_query = f"{query}%"
            stmt = stmt.where(
                or_(
                    Registration.data["First Name"].astext.ilike(search_query),
                    Registration.data["Last Name"].astext.ilike(search_query),
                    func.concat(
                        Registration.data["First Name"].astext,
                        " ",
                        Registration.data["Last Name"].astext,
                    ).ilike(search_query),
                )
            )

        stmt = stmt.limit(limit)

        async with self.session() as session:
            results = await session.execute(stmt)

            output = []
            for row in results.all():
                reg_id, data = row
                data = data or {}
                first_name = data.get("First Name", "")
                last_name = data.get("Last Name", "")
                output.append(
                    RegistrationNameSearchModel(
                        id=reg_id, first_name=first_name, last_name=last_name
                    )
                )

            await self.audit_log([model.id for model in output], "registration", "read")

            return output

    @no_audit
    async def list_unmatched(self) -> List[str]:
        stmt = (
            select(Registration.id)
            .where(Registration.status != "pending")
            .where(
                or_(
                    Registration.matched_date.is_(None),
                    Registration.modified_date > Registration.matched_date,
                )
            )
        )
        async with self.session() as session:
            registrations = await session.scalars(stmt)
            return list(registrations)

    @no_audit
    async def mark_matched(self, id: str):
        stmt = select(Registration).where(Registration.id == id)
        async with self.session() as session:
            registration = await session.scalar(stmt)
            if registration:
                registration.matched_date = datetime.now(UTC)
                await session.commit()

    @no_audit
    async def list_leader_emails(
        self, group_id: str | None = None, alert_type: str = "new_registration"
    ) -> List[str]:
        """
        Returns a list of emails of global leaders and (optionally) group leaders who have opted into alerts.
        """
        stmt = (
            select(User.email)
            .join(
                Group,
                or_(
                    User.registration.has(
                        Registration.role.has(Role.features.any("allgroups"))
                    ),
                    (
                        Group.leaders.any(Registration.id == User.registration_id)
                        if group_id
                        else False
                    ),
                ),
            )
            .join(Preferences, Preferences.user_id == User.id, isouter=True)
            .where(
                or_(
                    Preferences.email_types == null(),
                    Preferences.email_types.any(alert_type),
                )
            )
        )

        if group_id:
            stmt = stmt.where(
                or_(
                    User.registration.has(
                        Registration.role.has(Role.features.any("allgroups"))
                    ),
                    Group.id == group_id,
                )
            )
        else:
            stmt = stmt.where(
                User.registration.has(
                    Registration.role.has(Role.features.any("allgroups"))
                )
            )

        stmt = stmt.distinct(User.email)

        async with self.session() as session:
            emails = await session.scalars(stmt)

            return [e for e in emails if e]
