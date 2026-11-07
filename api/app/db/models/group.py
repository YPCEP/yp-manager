from datetime import datetime

from app.db.models.base import Base
from sqlalchemy import Boolean, DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship


class GroupMemberLink(Base):
    __tablename__ = "groupmemberlink"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    group_id: Mapped[str] = mapped_column(
        String, ForeignKey("group.id", ondelete="CASCADE"), index=True, nullable=False
    )
    member_id: Mapped[str] = mapped_column(
        String,
        ForeignKey("registration.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )


class GroupLeaderLink(Base):
    __tablename__ = "groupleaderlink"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    group_id: Mapped[str] = mapped_column(
        String, ForeignKey("group.id", ondelete="CASCADE"), index=True, nullable=False
    )
    leader_id: Mapped[str] = mapped_column(
        String,
        ForeignKey("registration.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )


class Group(Base):
    __tablename__ = "group"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    name: Mapped[str] = mapped_column(String, nullable=False, unique=True)

    leaders: Mapped[list["Registration"]] = relationship(
        "Registration",
        secondary="groupleaderlink",
        back_populates="led_groups",
        passive_deletes=True,
    )
    members: Mapped[list["Registration"]] = relationship(
        "Registration",
        secondary="groupmemberlink",
        back_populates="groups",
        passive_deletes=True,
    )

    registrations_open: Mapped[bool] = mapped_column(
        Boolean, default=False, nullable=False
    )

    created_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class GroupHistory(Base):
    __tablename__ = "grouphistory"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    name: Mapped[str] = mapped_column(String, nullable=False)

    orig_id: Mapped[str | None] = mapped_column(String)
    modified_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    modified_by: Mapped[str] = mapped_column(String, nullable=False)
    modified_reason: Mapped[str] = mapped_column(
        String, default="updated", nullable=False
    )
