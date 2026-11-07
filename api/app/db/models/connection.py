from datetime import datetime

from app.db.models.base import Base
from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship


class Connection(Base):
    __tablename__ = "connection"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    user_id: Mapped[str] = mapped_column(
        String, ForeignKey("user.id", ondelete="CASCADE"), index=True, nullable=False
    )
    candidate_registration_id: Mapped[str] = mapped_column(
        String,
        ForeignKey("registration.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    summary: Mapped[str | None] = mapped_column(String, nullable=True)
    message: Mapped[str | None] = mapped_column(String, nullable=True)
    status: Mapped[str] = mapped_column(String, default="watching", nullable=False)

    created_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    modified_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    user: Mapped["User"] = relationship("User", back_populates="connections")
    candidate_registration: Mapped["Registration"] = relationship(
        "Registration", back_populates="connections"
    )
