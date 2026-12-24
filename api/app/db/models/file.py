from datetime import datetime

from app.db.models.base import Base
from pgvector.sqlalchemy import Vector
from sqlalchemy import DateTime, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship


class File(Base):
    __tablename__ = "file"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    uri: Mapped[str] = mapped_column(String, nullable=False, unique=True)
    name: Mapped[str] = mapped_column(String, nullable=True)
    s3_key: Mapped[str] = mapped_column(String, nullable=True)

    registration_id: Mapped[str] = mapped_column(
        String, ForeignKey("registration.id", ondelete="CASCADE"), index=True
    )
    uploader_id: Mapped[str] = mapped_column(
        String, ForeignKey("user.id", ondelete="SET NULL"), index=True, nullable=True
    )
    upload_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    scheduled_deletion_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    embeddings: Mapped[list] = mapped_column(Vector(), nullable=True)
    contents: Mapped[str] = mapped_column(Text, nullable=True)

    registration: Mapped["Registration"] = relationship(
        "Registration", back_populates="files"
    )
