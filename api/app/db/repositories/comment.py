from datetime import datetime
from typing import List

from app.db.models import (
    Comment,
    CommentHistory,
    CommentSubscription,
    Registration,
    User,
)
from app.db.repositories.base import (
    DataModel,
    GenericRepository,
    QueryModel,
    no_audit,
)
from app.exceptions import NotFoundError
from app.hooks.comment_created import CommentCreatedHook
from app.hooks.invalidate_ai_summary import InvalidateSummaryHook
from sqlalchemy import func, or_, select


class CommentModel(DataModel):
    registration_id: str
    # Anonymized (deleted) commenters have no ID.
    commenter_id: str | None
    content: str
    date: datetime


class CommentQueryModel(QueryModel):
    registration_id: str | None = None
    registration_ids: list[str] | None = None
    search_term: str | None = None


class CommentRepository(GenericRepository[CommentModel, CommentQueryModel, Comment]):
    async def list(self, query: CommentQueryModel) -> list[CommentModel]:
        stmt = (
            select(Comment)
            .where(Comment.registration_id.in_(await self.utils.readable_registrations))
            .offset(query.start)
            .order_by(Comment.date.desc())
        )
        if query.registration_id:
            stmt = stmt.where(Comment.registration_id == query.registration_id)
        if query.registration_ids:
            stmt = stmt.where(Comment.registration_id.in_(query.registration_ids))
        if query.search_term:
            stmt = stmt.where(Comment.content.ilike(f"%{query.search_term}%"))
        if query.limit > 0:
            stmt = stmt.limit(query.limit)

        async with self.session() as session:
            results = await session.scalars(stmt)
            models = [CommentModel.model_validate(r) for r in results]
            await self.audit_log([model.id for model in models], "comment", "read")
            return models

    @no_audit
    async def count_by_registrations(
        self, registration_ids: List[str]
    ) -> dict[str, int]:
        """
        Count the comments on each registration, filtered by what we're allowed to read.
        Returns a mapping of registration ID to comment count.
        """
        if not registration_ids:
            return {}

        stmt = (
            select(Comment.registration_id, func.count(Comment.id))
            .where(Comment.registration_id.in_(registration_ids))
            .where(Comment.registration_id.in_(await self.utils.readable_registrations))
            .group_by(Comment.registration_id)
        )

        async with self.session() as session:
            rows = await session.execute(stmt)
            return {registration_id: count for registration_id, count in rows}

    async def create(self, content: str, registration_id: str) -> str | None:
        writable_registrations = await self.utils.writable_registrations

        stmt = (
            select(Registration.id)
            .where(Registration.id == registration_id)
            .where(Registration.id.in_(writable_registrations))
        )

        async with self.session() as session:
            valid_reg_id = await session.scalar(stmt)
            if not valid_reg_id:
                return None

            commenter_id = await self.utils.subject_id

            db_comment = Comment(
                content=content,
                commenter_id=commenter_id,
                registration_id=valid_reg_id,
            )

            session.add(db_comment)
            await session.commit()
            await session.refresh(db_comment)

            await CommentCreatedHook().evaluate(db_comment.id)
            await InvalidateSummaryHook().evaluate(db_comment.registration_id)

            await self.audit_log(
                db_comment.id,
                "comment",
                "create",
                None,
                CommentModel.model_validate(db_comment),
            )

            return db_comment.id

    async def subscribe(self, registration_id: str) -> bool:
        own_id = await self.utils.subject_id
        if not own_id:
            return False

        async with self.session() as session:
            stmt = select(CommentSubscription).where(
                CommentSubscription.registration_id == registration_id,
                CommentSubscription.subscriber_id == own_id,
            )
            existing = await session.scalar(stmt)
            if not existing:
                sub = CommentSubscription(
                    registration_id=registration_id, subscriber_id=own_id
                )
                session.add(sub)
                await session.commit()

                await self.audit_log(registration_id, "comment", "subscribe")
        return True

    async def unsubscribe(self, registration_id: str) -> bool:
        own_id = await self.utils.subject_id
        if not own_id:
            return False

        async with self.session() as session:
            stmt = select(CommentSubscription).where(
                CommentSubscription.registration_id == registration_id,
                CommentSubscription.subscriber_id == own_id,
            )
            existing = await session.scalar(stmt)
            if existing:
                await session.delete(existing)
                await session.commit()

                await self.audit_log(registration_id, "comment", "unsubscribe")
        return True

    async def delete(self, id: str) -> bool:
        subject_id = await self.utils.subject_id

        stmt = (
            select(Comment)
            .where(Comment.id == id)
            .where(
                or_(
                    Comment.commenter_id == subject_id,
                )
            )
        )
        async with self.session() as session:
            db_comment = await session.scalar(stmt)
            if not db_comment:
                return False

            before = CommentModel.model_validate(db_comment)

            await session.delete(db_comment)

            history = CommentHistory(
                registration_id=db_comment.registration_id,
                commenter_id=db_comment.commenter_id,
                content=db_comment.content,
                orig_id=db_comment.id,
                modified_by=subject_id,
            )
            session.add(history)
            await session.commit()

            await InvalidateSummaryHook().evaluate(db_comment.registration_id)

            await self.audit_log(db_comment.id, "comment", "delete", before)
            return True

    @no_audit
    async def get_commenter_name(self, comment_id: str) -> str:
        async with self.session() as session:
            stmt = (
                select(User.first_name, User.last_name)
                .join(Comment, Comment.commenter_id == User.id)
                .where(Comment.id == comment_id)
            )
            row = (await session.execute(stmt)).first()
            if row:
                return f"{row.first_name} {row.last_name}"

            # No joined user means either the comment is missing or its
            # commenter was deleted. Distinguish so callers keep the same error.
            comment_exists = await session.scalar(
                select(Comment.id).where(Comment.id == comment_id)
            )
            if not comment_exists:
                raise NotFoundError("Comment not found")

            return "(Deleted user)"
