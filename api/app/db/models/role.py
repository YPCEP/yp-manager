from app.db.models.base import Base
from sqlalchemy import Boolean, String, func
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship


class Role(Base):
    __tablename__ = "role"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    name: Mapped[str] = mapped_column(String, nullable=False, unique=True)
    flags: Mapped[list[str]] = mapped_column(ARRAY(String), nullable=False)

    can_read_ids: Mapped[list[str]] = mapped_column(ARRAY(String), nullable=False)
    can_write_ids: Mapped[list[str]] = mapped_column(ARRAY(String), nullable=False)
    features: Mapped[list[str]] = mapped_column(ARRAY(String), nullable=False)
    match_roles: Mapped[list[str]] = mapped_column(ARRAY(String), server_default="{}")

    # Protected roles can never be deleted. Managed directly in the database.
    protected: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default="false"
    )

    # Locked roles can never be changed or deleted. Managed directly in the database.
    locked: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default="false"
    )

    registrations: Mapped[list["Registration"]] = relationship(
        "Registration", back_populates="role", foreign_keys="Registration.role_id"
    )
    proxy_users: Mapped[list["User"]] = relationship(
        "User",
        back_populates="proxy_role",
        foreign_keys="User.proxy_role_id",
        passive_deletes=True,
    )
