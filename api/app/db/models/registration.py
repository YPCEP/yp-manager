from datetime import datetime
from typing import Any

from app.db.models.base import Base
from sqlalchemy import DateTime, ForeignKey, Index, String, func, text
from sqlalchemy.dialects.postgresql import JSONB, TSVECTOR
from sqlalchemy.orm import Mapped, mapped_column, relationship


class Registration(Base):
    __tablename__ = "registration"

    # Indexes
    # The tsvector and trigram indexes support the registration search queries.
    __table_args__ = (
        Index(
            "ix_registration_search_vector",
            "search_vector",
            postgresql_using="gin",
        ),
        Index(
            "ix_registration_data_trgm",
            # The whole JSONB payload cast to text, indexed for similarity searches.
            # The cast is parenthesized because index expressions must be complete.
            text("(data::text) gin_trgm_ops"),
            postgresql_using="gin",
        ),
    )

    # Columns

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    status: Mapped[str] = mapped_column(String, nullable=False, default="pending")
    role_id: Mapped[str] = mapped_column(
        String, ForeignKey("role.id"), index=True, nullable=False
    )
    data: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    summary: Mapped[str | None] = mapped_column(String, nullable=True)
    summary_concise: Mapped[object | dict | None] = mapped_column(JSONB, nullable=True)
    hints: Mapped[list[dict[str, str]] | None] = mapped_column(JSONB, nullable=True)
    next_steps: Mapped[str | None] = mapped_column(String, nullable=True)
    search_vector: Mapped[str | None] = mapped_column(TSVECTOR)

    created_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    modified_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    matched_date: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    reminder_date: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        default=text("NOW() + INTERVAL '3 days'"),  # 3 days from now
        nullable=True,
    )  # When to send a pending alert email
    notification_date: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )  # When the new registration alert was sent, or None if not yet sent

    # Relationships

    user: Mapped["User | None"] = relationship("User", back_populates="registration")
    connections: Mapped[list["Connection"]] = relationship(
        "Connection",
        back_populates="candidate_registration",
        passive_deletes=True,
    )

    role: Mapped["Role"] = relationship(
        "Role", back_populates="registrations", foreign_keys=[role_id]
    )

    activities: Mapped[list["Activity"]] = relationship(
        "Activity",
        back_populates="assigned_to",
        foreign_keys="Activity.assigned_to_id",
        passive_deletes=True,
    )
    led_activities: Mapped[list["Activity"]] = relationship(
        "Activity",
        back_populates="assigned_by",
        foreign_keys="Activity.assigned_by_id",
        passive_deletes=True,
    )

    created_assignments: Mapped[list["Assignment"]] = relationship(
        "Assignment",
        back_populates="assigner",
        foreign_keys="Assignment.assigner_id",
        passive_deletes=True,
    )
    led_assignments: Mapped[list["Assignment"]] = relationship(
        "Assignment",
        back_populates="parent",
        foreign_keys="Assignment.parent_id",
        passive_deletes=True,
    )
    assignments: Mapped[list["Assignment"]] = relationship(
        "Assignment",
        back_populates="child",
        foreign_keys="Assignment.child_id",
        passive_deletes=True,
    )

    led_groups: Mapped[list["Group"]] = relationship(
        "Group",
        secondary="groupleaderlink",
        back_populates="leaders",
        passive_deletes=True,
    )
    groups: Mapped[list["Group"]] = relationship(
        "Group",
        secondary="groupmemberlink",
        back_populates="members",
        passive_deletes=True,
    )

    # Attached data
    comments: Mapped[list["Comment"]] = relationship(
        "Comment",
        back_populates="registration",
        passive_deletes=True,
    )
    files: Mapped[list["File"]] = relationship(
        "File",
        back_populates="registration",
        passive_deletes=True,
    )

    # Match feedback where this registration is the target
    target_match_feedback: Mapped["MatchFeedback"] = relationship(
        "MatchFeedback",
        back_populates="target_registration",
        foreign_keys="MatchFeedback.target_registration_id",
        passive_deletes=True,
    )
    # Match feedback where this registration is the test
    test_match_feedback: Mapped["MatchFeedback"] = relationship(
        "MatchFeedback",
        back_populates="test_registration",
        foreign_keys="MatchFeedback.test_registration_id",
        passive_deletes=True,
    )


class RegistrationHistory(Base):
    __tablename__ = "registrationhistory"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    status: Mapped[str] = mapped_column(String, nullable=False, default="pending")
    role_id: Mapped[str] = mapped_column(
        String, ForeignKey("role.id"), index=True, nullable=False
    )
    data: Mapped[object | dict] = mapped_column(JSONB, default=dict)
    summary: Mapped[str | None] = mapped_column(String, nullable=True)
    summary_concise: Mapped[object | dict | None] = mapped_column(JSONB, nullable=True)
    hints: Mapped[object | list | None] = mapped_column(JSONB, nullable=True)
    next_steps: Mapped[str | None] = mapped_column(String, nullable=True)

    orig_id: Mapped[str | None] = mapped_column(String)
    modified_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=True
    )
    modified_by: Mapped[str] = mapped_column(String, nullable=False)
    modified_reason: Mapped[str] = mapped_column(
        String, nullable=False, default="updated"
    )
