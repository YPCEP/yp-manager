from datetime import datetime

from app.db.models.base import Base
from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship


class User(Base):
    __tablename__ = "user"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    email: Mapped[str | None] = mapped_column(String, nullable=True, unique=True)

    first_name: Mapped[str] = mapped_column(String, nullable=False)
    last_name: Mapped[str] = mapped_column(String, nullable=False)

    proxy_role_id: Mapped[str | None] = mapped_column(
        String, ForeignKey("role.id", ondelete="SET NULL"), index=True
    )
    registration_id: Mapped[str | None] = mapped_column(
        String, ForeignKey("registration.id", ondelete="SET NULL"), index=True
    )

    oauth_provider: Mapped[str | None] = mapped_column(String)
    avatar_uri: Mapped[str | None] = mapped_column(String)

    created_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    registration: Mapped["Registration | None"] = relationship(
        "Registration", back_populates="user"
    )
    proxy_role: Mapped["Role | None"] = relationship(
        "Role", back_populates="proxy_users", foreign_keys=[proxy_role_id]
    )

    comments: Mapped[list["Comment"]] = relationship(
        "Comment",
        back_populates="commenter",
        passive_deletes=True,
    )
    chats: Mapped[list["Chat"]] = relationship(
        "Chat",
        back_populates="user",
        passive_deletes=True,
    )
    connections: Mapped[list["Connection"]] = relationship(
        "Connection",
        back_populates="user",
        passive_deletes=True,
    )

    preferences: Mapped["Preferences"] = relationship(
        "Preferences",
        back_populates="user",
        passive_deletes=True,
    )

    match_feedback: Mapped[list["MatchFeedback"]] = relationship(
        "MatchFeedback",
        back_populates="voter",
        passive_deletes=True,
    )
