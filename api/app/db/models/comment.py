from datetime import datetime

from app.db.models.base import Base
from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship


class Comment(Base):
    __tablename__ = "comment"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    registration_id: Mapped[str] = mapped_column(
        String,
        ForeignKey("registration.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    commenter_id: Mapped[str | None] = mapped_column(
        String, ForeignKey("user.id", ondelete="SET NULL"), index=True, nullable=True
    )
    content: Mapped[str] = mapped_column(String, nullable=False)
    date: Mapped[datetime] = mapped_column(
        "comment_date",
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    commenter: Mapped["User"] = relationship("User", back_populates="comments")
    registration: Mapped["Registration"] = relationship(
        "Registration", back_populates="comments"
    )


class CommentHistory(Base):
    __tablename__ = "commenthistory"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    registration_id: Mapped[str] = mapped_column(String, nullable=False)
    commenter_id: Mapped[str] = mapped_column(String, nullable=False)
    content: Mapped[str] = mapped_column(String, nullable=False)

    orig_id: Mapped[str | None] = mapped_column(String)
    modified_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    modified_by: Mapped[str] = mapped_column(String, nullable=False)
    modified_reason: Mapped[str] = mapped_column(
        String, default="updated", nullable=False
    )


class CommentSubscription(Base):
    __tablename__ = "commentsubscription"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    registration_id: Mapped[str] = mapped_column(
        String,
        ForeignKey("registration.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    subscriber_id: Mapped[str] = mapped_column(
        String, ForeignKey("user.id", ondelete="CASCADE"), index=True, nullable=False
    )

    subscriber: Mapped["User"] = relationship("User")
    registration: Mapped["Registration"] = relationship("Registration")
