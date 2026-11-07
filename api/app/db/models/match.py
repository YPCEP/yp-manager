from datetime import datetime

from app.db.models.base import Base
from app.db.models.registration import Registration
from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship


class MatchCache(Base):
    __tablename__ = "matchcache"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    target_id: Mapped[str] = mapped_column(
        String,
        ForeignKey("registration.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    role: Mapped[str] = mapped_column(
        String, ForeignKey("role.id"), index=True, nullable=False
    )

    # Result data
    candidate_id: Mapped[str] = mapped_column(
        String,
        ForeignKey("registration.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    score: Mapped[int] = mapped_column(Integer, nullable=True)
    summary: Mapped[str] = mapped_column(String, nullable=True)

    created_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    target: Mapped["Registration"] = relationship(
        "Registration", foreign_keys=[target_id]
    )
    candidate: Mapped["Registration"] = relationship(
        "Registration", foreign_keys=[candidate_id]
    )


class MatchFeedback(Base):
    __tablename__ = "matchfeedback"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    voter_id: Mapped[str] = mapped_column(
        String, ForeignKey("user.id", ondelete="CASCADE"), index=True, nullable=False
    )
    vote_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    target_registration_id: Mapped[str] = mapped_column(
        String,
        ForeignKey("registration.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    test_registration_id: Mapped[str] = mapped_column(
        String,
        ForeignKey("registration.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )

    score: Mapped[float] = mapped_column(Float, nullable=False)
    score_weights: Mapped[object] = mapped_column(JSONB, default=dict, nullable=False)

    relevance: Mapped[int] = mapped_column(Integer, nullable=False)
    description: Mapped[str] = mapped_column(String, nullable=True)

    voter: Mapped["User"] = relationship(
        "User", back_populates="match_feedback", foreign_keys=[voter_id]
    )
    target_registration: Mapped["Registration"] = relationship(
        "Registration",
        back_populates="target_match_feedback",
        foreign_keys=[target_registration_id],
    )
    test_registration: Mapped["Registration"] = relationship(
        "Registration",
        back_populates="test_match_feedback",
        foreign_keys=[test_registration_id],
    )
