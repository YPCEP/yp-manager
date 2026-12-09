from datetime import datetime
from typing import Any

from app.db.models.base import Base
from sqlalchemy import DateTime, ForeignKey, Index, String, func, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column


class AuditLog(Base):
    """
    Immutable record of an auditable event.

    A row describes what happened (``target_type`` and ``target_id``),
    which role performed it, and the outcome (``status``). The actor's
    user ID is deliberately not stored here; it lives in ``LogUserLink``
    so the log can be pseudonymized independently of the actor.
    """

    __tablename__ = "auditlog"

    __table_args__ = (
        # Composite index for looking up the history of a single target.
        Index("ix_auditlog_target", "target_type", "target_id"),
    )

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), index=True, nullable=False
    )
    role_id: Mapped[str] = mapped_column(
        String, ForeignKey("role.id"), index=True, nullable=False
    )
    target_type: Mapped[str] = mapped_column(String, nullable=False)
    target_id: Mapped[str] = mapped_column(String, nullable=False)

    # Set instead of a user when the event comes from a non-user service.
    service_id: Mapped[str | None] = mapped_column(String, nullable=True)

    action: Mapped[str] = mapped_column(String, nullable=False)
    status: Mapped[str] = mapped_column(String, nullable=False)

    # Calculated by the audit service from the before/after payloads.
    change: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)


class LogUserLink(Base):
    """
    Maps a log row to the user that produced it.

    Keeping the user ID out of ``AuditLog`` allows the link to be
    removed (or rotated) to pseudonymize existing logs without losing
    the event itself. ``log_id`` is intentionally not a foreign key so
    the link table can be managed and purged independently.
    """

    __tablename__ = "loguserlink"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    log_type: Mapped[str] = mapped_column(String, index=True, nullable=False)
    log_id: Mapped[str] = mapped_column(String, index=True, nullable=False)
    user_id: Mapped[str] = mapped_column(
        String,
        ForeignKey("user.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    net_ip: Mapped[str | None] = mapped_column(String, nullable=True)
    net_user_agent: Mapped[str | None] = mapped_column(String, nullable=True)

    # `metadata` is reserved by the declarative API, so the attribute
    # is named `event_metadata` while the database column keeps the name.
    event_metadata: Mapped[dict[str, Any]] = mapped_column(
        "metadata",
        JSONB,
        default=dict,
        server_default=text("'{}'::jsonb"),
        nullable=False,
    )
