from datetime import datetime

from app.db.models.base import Base
from sqlalchemy import ARRAY, Boolean, DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship


class Preferences(Base):
    __tablename__ = "preferences"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    user_id: Mapped[str] = mapped_column(
        String, ForeignKey("user.id", ondelete="CASCADE"), index=True, nullable=False
    )
    email_types: Mapped[list[str]] = mapped_column(
        ARRAY(String), default=[], nullable=False
    )
    enable_analytics: Mapped[bool] = mapped_column(
        Boolean, default=False, nullable=False
    )
    allow_ai: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    user: Mapped["User"] = relationship("User", back_populates="preferences")


class PreferencesHistory(Base):
    __tablename__ = "preferenceshistory"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    user_id: Mapped[str] = mapped_column(String, nullable=False)
    email_types: Mapped[list[str]] = mapped_column(
        ARRAY(String), default=[], nullable=False
    )
    enable_analytics: Mapped[bool] = mapped_column(
        Boolean, default=True, nullable=False
    )
    allow_ai: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    orig_id: Mapped[str | None] = mapped_column(String)
    modified_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    modified_by: Mapped[str] = mapped_column(String, nullable=False)
    modified_reason: Mapped[str] = mapped_column(
        String, default="updated", nullable=False
    )
