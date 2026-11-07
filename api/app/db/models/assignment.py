from datetime import datetime

from app.db.models.base import Base
from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship


class Assignment(Base):
    __tablename__ = "assignment"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    assigner_id: Mapped[str] = mapped_column(
        String,
        ForeignKey("registration.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    parent_id: Mapped[str] = mapped_column(
        String,
        ForeignKey("registration.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    child_id: Mapped[str] = mapped_column(
        String,
        ForeignKey("registration.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    type: Mapped[str] = mapped_column(String, default="default", nullable=False)

    assigner: Mapped["Registration"] = relationship(
        "Registration", back_populates="created_assignments", foreign_keys=[assigner_id]
    )
    parent: Mapped["Registration"] = relationship(
        "Registration", back_populates="led_assignments", foreign_keys=[parent_id]
    )
    child: Mapped["Registration"] = relationship(
        "Registration", back_populates="assignments", foreign_keys=[child_id]
    )

    created_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class AssignmentHistory(Base):
    __tablename__ = "assignmenthistory"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    assigner_id: Mapped[str] = mapped_column(String, nullable=False)
    parent_id: Mapped[str] = mapped_column(String, nullable=False)
    child_id: Mapped[str] = mapped_column(String, nullable=False)
    type: Mapped[str] = mapped_column(String, default="default", nullable=False)

    orig_id: Mapped[str | None] = mapped_column(String)
    modified_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    modified_by: Mapped[str] = mapped_column(String, nullable=False)
    modified_reason: Mapped[str] = mapped_column(
        String, default="updated", nullable=False
    )
