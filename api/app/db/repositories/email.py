import datetime
import typing
from typing import List

from app.db.data_utils import DataUtils
from app.db.models import Email, User
from app.db.repositories.base import DataModel, GenericRepository, QueryModel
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
            return [EmailModel.model_validate(e) for e in emails]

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
            return [EmailModel.model_validate(e) for e in emails]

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

    async def get_existing_uris(self, uris: typing.List[str]) -> List:
        """
        Check which of the supplied URIs exist in the database.
        """
        async with self.session() as session:
            # Find existing emails.
            stmt = select(Email.uri).where(Email.uri.in_(uris))
            existing_uris = await session.scalars(stmt)

            return list(set(existing_uris))

    async def set_indexed(self, ids: typing.List[str], is_indexed: bool):
        """
        Set email indexed status from a list of email IDs.
        """
        async with self.session() as session:
            stmt = update(Email).where(Email.id.in_(ids)).values(is_indexed=is_indexed)
            await session.execute(stmt)
            await session.commit()
