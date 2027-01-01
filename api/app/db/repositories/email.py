import datetime
import typing
from collections import defaultdict
from typing import List

from app.db.data_utils import DataUtils
from app.db.models import Email, Registration, User
from app.db.repositories.base import (
    DataModel,
    GenericRepository,
    QueryModel,
    no_audit,
)
from sqlalchemy import or_, select, update


class EmailModel(DataModel):
    uri: str
    message_id: str | None = None
    sent_by: str
    sent_to: list[str]
    subject: str
    content: str
    sent_date: datetime.datetime
    is_indexed: bool = False


class EmailQueryModel(QueryModel):
    sent_by: str | list[str] | None = None
    sent_to: str | list[str] | None = None
    uri: str | None = None
    is_indexed: bool | None = None


class EmailRepository(GenericRepository[EmailModel, EmailQueryModel, Email]):
    async def list(self, query: EmailQueryModel) -> list[EmailModel]:
        stmt = select(Email).offset(query.start)

        if query.sent_by is not None:
            if isinstance(query.sent_by, str):
                query.sent_by = [query.sent_by]
            stmt = stmt.where(Email.sent_by.in_(query.sent_by))

        if query.sent_to is not None:
            if isinstance(query.sent_to, str):
                query.sent_to = [query.sent_to]
            stmt = stmt.where(Email.sent_to.in_(query.sent_to))

        if query.uri:
            stmt = stmt.where(Email.uri == query.uri)

        if query.is_indexed is not None:
            stmt = stmt.where(Email.is_indexed == query.is_indexed)

        if query.limit > 0:
            stmt = stmt.limit(query.limit)

        async with self.session() as session:
            emails = await session.scalars(stmt)
            models = [EmailModel.model_validate(e) for e in emails]
            await self.audit_log([model.id for model in models], "email", "read")
            return models

    async def list_for_registration(self, registration_id: str) -> List[EmailModel]:
        """
        List emails involving a registration that the current subject may read.
        """
        utils = DataUtils(self.token)
        own_id = await utils.subject_id
        can_read_all = await utils.check_feature("all_emails", error_on_fail=False)

        async with self.session() as session:
            # A registration's email may be stored on the registration data or on
            # the linked user, so match either one.
            data_email = await session.scalar(
                select(Registration.data["Email"].astext).where(
                    Registration.id == registration_id
                )
            )
            user_email = await session.scalar(
                select(User.email).where(User.registration_id == registration_id)
            )

            participant_emails = [email for email in (data_email, user_email) if email]
            if not participant_emails:
                return []

            stmt = select(Email).where(
                or_(
                    Email.sent_by.in_(participant_emails),
                    Email.sent_to.overlap(participant_emails),
                )
            )

            # Without the all_emails feature, the subject must also be a
            # participant in the email.
            if not can_read_all:
                own_email = (
                    select(User.email).where(User.id == own_id).scalar_subquery()
                )
                stmt = stmt.where(
                    or_(
                        Email.sent_by == own_email,
                        Email.sent_to.any(own_email),
                    )
                )

            stmt = stmt.order_by(Email.sent_date.desc())

            emails = await session.scalars(stmt)
            models = [EmailModel.model_validate(email) for email in emails]
            await self.audit_log([model.id for model in models], "email", "read")
            return models

    async def list_readable(self):
        own_id = await DataUtils(self.token).subject_id

        async with self.session() as session:
            own_email = select(User.email).where(User.id == own_id).scalar_subquery()

            stmt = select(Email).where(
                or_(
                    Email.sent_by == own_email,
                    Email.sent_to.any(own_email),
                )
            )

            emails = await session.scalars(stmt)
            models = [EmailModel.model_validate(e) for e in emails]
            await self.audit_log([model.id for model in models], "email", "read")
            return models

    @no_audit
    async def count_by_registrations(
        self, registration_ids: List[str]
    ) -> dict[str, int]:
        """
        Count the emails involving each registration that the current subject may read.
        Returns a mapping of registration ID to email count.
        """
        if not registration_ids:
            return {}

        utils = DataUtils(self.token)
        own_id = await utils.subject_id
        can_read_all = await utils.check_feature("all_emails", error_on_fail=False)

        async with self.session() as session:
            # A registration's participant emails may be stored on the registration data or on
            # the linked user, so gather both for every registration.
            data_rows = await session.execute(
                select(Registration.id, Registration.data["Email"].astext).where(
                    Registration.id.in_(registration_ids)
                )
            )
            user_rows = await session.execute(
                select(User.registration_id, User.email).where(
                    User.registration_id.in_(registration_ids)
                )
            )

            participant_emails: dict[str, set[str]] = defaultdict(set)
            for registration_id, email in data_rows:
                if email:
                    participant_emails[registration_id].add(email)
            for registration_id, email in user_rows:
                if email:
                    participant_emails[registration_id].add(email)

            all_participants = {
                email for emails in participant_emails.values() for email in emails
            }
            if not all_participants:
                return {}

            stmt = select(Email.sent_by, Email.sent_to).where(
                or_(
                    Email.sent_by.in_(list(all_participants)),
                    Email.sent_to.overlap(list(all_participants)),
                )
            )

            # Without the all_emails feature, the subject must also be a participant
            # in the email.
            if not can_read_all:
                own_email = await session.scalar(
                    select(User.email).where(User.id == own_id)
                )
                if not own_email:
                    return {}
                stmt = stmt.where(
                    or_(
                        Email.sent_by == own_email,
                        Email.sent_to.any(own_email),
                    )
                )

            # Index each participant email to the registrations it belongs to, so an email
            # is attributed to every matching registration without scanning all of them.
            email_to_registrations: dict[str, list[str]] = defaultdict(list)
            for registration_id, emails in participant_emails.items():
                for email in emails:
                    email_to_registrations[email].append(registration_id)

            counts: dict[str, int] = defaultdict(int)
            emails = await session.execute(stmt)
            for sent_by, sent_to in emails:
                candidates: set[str] = set()
                for email in {sent_by, *(sent_to or [])}:
                    candidates.update(email_to_registrations.get(email, []))
                for registration_id in candidates:
                    counts[registration_id] += 1

            return dict(counts)

    @no_audit
    async def get_readable_ids(self) -> List[str]:
        own_id = await DataUtils(self.token).subject_id

        async with self.session() as session:
            own_email = select(User.email).where(User.id == own_id).scalar_subquery()

            stmt = select(Email.id).where(
                or_(
                    Email.sent_by == own_email,
                    Email.sent_to.any(own_email),
                )
            )

            ids = await session.scalars(stmt)
            return list(ids)

    @no_audit
    async def get_existing_uris(self, uris: typing.List[str]) -> List:
        """
        Check which of the supplied URIs exist in the database.
        """
        async with self.session() as session:
            # Find existing emails.
            stmt = select(Email.uri).where(Email.uri.in_(uris))
            existing_uris = await session.scalars(stmt)

            return list(set(existing_uris))

    @no_audit
    async def set_indexed(self, ids: typing.List[str], is_indexed: bool):
        """
        Set email indexed status from a list of email IDs.
        """
        async with self.session() as session:
            stmt = update(Email).where(Email.id.in_(ids)).values(is_indexed=is_indexed)
            await session.execute(stmt)
            await session.commit()
