from datetime import date

from app.db.models.base import Base
from sqlalchemy import Boolean, Date, String, func
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column


class Email(Base):
    __tablename__ = "email"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    uri: Mapped[str] = mapped_column(String, nullable=False)

    message_id: Mapped[str] = mapped_column(
        String, nullable=True
    )  # Email messages id for replies.

    sent_to: Mapped[list[str]] = mapped_column(ARRAY(String), nullable=True)
    sent_by: Mapped[str] = mapped_column(String, nullable=True)

    subject: Mapped[str] = mapped_column(String, nullable=False)
    content: Mapped[str | None] = mapped_column(String, nullable=True)
    sent_date: Mapped[date] = mapped_column(Date, nullable=False)
    is_indexed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
