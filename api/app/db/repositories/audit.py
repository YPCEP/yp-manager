from datetime import datetime
from typing import Any

from app.db.models import AuditLog, LogUserLink
from app.db.repositories.base import (
    DataModel,
    GenericRepository,
    QueryModel,
    no_audit,
)
from pydantic import Field
from sqlalchemy import delete, select


class AuditLogModel(DataModel):
    """Data model for a single `auditlog` row."""

    timestamp: datetime | None = None
    role_id: str
    target_type: str
    target_id: str
    service_id: str | None = None
    action: str
    status: str = "ok"

    # Populated by the audit service, not by callers.
    change: dict[str, Any] | None = None


class LogUserLinkModel(DataModel):
    """Data model for a single `loguserlink` row."""

    log_type: str = "audit"
    log_id: str | None = None
    user_id: str
    net_ip: str | None = None
    net_user_agent: str | None = None

    # Exposed as `metadata` while the model attribute avoids the name
    # reserved by the SQLAlchemy declarative API.
    event_metadata: dict[str, Any] = Field(
        default_factory=dict, serialization_alias="metadata"
    )


class AuditQueryModel(QueryModel):
    """Filters for querying the audit log."""

    role_id: str | None = None
    target_type: str | None = None
    target_id: str | None = None
    status: str | None = None
    service_id: str | None = None
    start_date: datetime | None = None
    end_date: datetime | None = None


class AuditRepository(GenericRepository[AuditLogModel, AuditQueryModel, AuditLog]):
    @no_audit
    async def record(
        self, log: AuditLogModel, link: LogUserLinkModel | None = None
    ) -> str:
        """
        Write an audit row and, when supplied, its user link in one transaction.

        The link's `log_id` is filled in from the generated audit row so
        callers never have to correlate the two inserts themselves.
        """
        async with self.session() as session:
            db_log = AuditLog(**log.model_dump(exclude_unset=True))
            session.add(db_log)
            await session.flush()

            if link is not None and link.user_id is not None:
                link.log_id = db_log.id
                db_link = LogUserLink(**link.model_dump(exclude_unset=True))
                session.add(db_link)

            await session.commit()
            return db_log.id

    @no_audit
    async def list_links(
        self, log_id: str, log_type: str = "audit"
    ) -> list[LogUserLinkModel]:
        """Get every user link for a log row."""
        stmt = select(LogUserLink).where(
            LogUserLink.log_id == log_id,
            LogUserLink.log_type == log_type,
        )

        async with self.session() as session:
            results = await session.scalars(stmt)
            return [LogUserLinkModel.model_validate(r) for r in results]

    @no_audit
    async def pseudonymize_user(self, user_id: str) -> int:
        """
        Remove every link pointing at a user, keeping the audit rows intact.

        This is the mechanism that de-identifies existing logs: the events
        remain for compliance, but they can no longer be traced back to the
        user. Returns the number of links removed.
        """
        stmt = delete(LogUserLink).where(LogUserLink.user_id == user_id)

        async with self.session() as session:
            result = await session.execute(stmt)
            await session.commit()
            return result.rowcount

    @no_audit
    async def list(self, query: AuditQueryModel) -> list[AuditLogModel]:
        stmt = select(AuditLog).order_by(AuditLog.timestamp.desc(), AuditLog.id)

        if query.role_id:
            stmt = stmt.where(AuditLog.role_id == query.role_id)
        if query.target_type:
            stmt = stmt.where(AuditLog.target_type == query.target_type)
        if query.target_id:
            stmt = stmt.where(AuditLog.target_id == query.target_id)
        if query.status:
            stmt = stmt.where(AuditLog.status == query.status)
        if query.service_id:
            stmt = stmt.where(AuditLog.service_id == query.service_id)
        if query.start_date:
            stmt = stmt.where(AuditLog.timestamp >= query.start_date)
        if query.end_date:
            stmt = stmt.where(AuditLog.timestamp <= query.end_date)

        stmt = stmt.offset(query.start)
        if query.limit > 0:
            stmt = stmt.limit(query.limit)

        async with self.session() as session:
            results = await session.scalars(stmt)
            return [AuditLogModel.model_validate(r) for r in results]
