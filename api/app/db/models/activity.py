from datetime import date, datetime

from app.db.models.base import Base
from sqlalchemy import Date, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship


class Activity(Base):
    __tablename__ = "activity"

    # Columns

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    activity_type_id: Mapped[str] = mapped_column(
        String, ForeignKey("activitytype.id"), index=True, nullable=False
    )

    assigned_to_id: Mapped[str] = mapped_column(
        String,
        ForeignKey("registration.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    assigned_by_id: Mapped[str | None] = mapped_column(
        String, ForeignKey("registration.id", ondelete="SET NULL"), index=True
    )
    assigned_by_name: Mapped[str | None] = mapped_column(String)  # For external users

    activity_date: Mapped[date] = mapped_column(
        Date, server_default=func.now(), nullable=False
    )
    notes: Mapped[str | None] = mapped_column(String)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False)

    created_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    # Relationships

    activity_type: Mapped["ActivityType"] = relationship(
        "ActivityType", back_populates="dependants"
    )

    assigned_to: Mapped["Registration"] = relationship(
        "Registration", back_populates="activities", foreign_keys=[assigned_to_id]
    )
    assigned_by: Mapped["Registration | None"] = relationship(
        "Registration", back_populates="led_activities", foreign_keys=[assigned_by_id]
    )


class ActivityHistory(Base):
    __tablename__ = "activityhistory"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    activity_type_id: Mapped[str] = mapped_column(
        String, ForeignKey("activitytype.id"), index=True, nullable=False
    )

    assigned_to_id: Mapped[str] = mapped_column(String, nullable=False)
    assigned_by_id: Mapped[str | None] = mapped_column(String)
    assigned_by_name: Mapped[str | None] = mapped_column(String)

    activity_date: Mapped[date] = mapped_column(
        Date, server_default=func.now(), nullable=False
    )
    notes: Mapped[str | None] = mapped_column(String)
    data: Mapped[object] = mapped_column(JSONB, nullable=False)

    orig_id: Mapped[str | None] = mapped_column(String)
    modified_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    modified_by: Mapped[str] = mapped_column(String, nullable=False)
    modified_reason: Mapped[str] = mapped_column(
        String, default="updated", nullable=False
    )


class ActivityType(Base):
    __tablename__ = "activitytype"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    name: Mapped[str] = mapped_column(String, nullable=False)
    category: Mapped[str | None] = mapped_column(String, nullable=True)
    description: Mapped[str] = mapped_column(String, nullable=False)
    fields: Mapped[object] = mapped_column(JSONB, nullable=False)
    required_role_ids: Mapped[list[str]] = mapped_column(ARRAY(String), nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    dependants: Mapped[list["Activity"]] = relationship(
        "Activity", back_populates="activity_type"
    )
