from app.db.models.base import Base
from sqlalchemy import String, func
from sqlalchemy.orm import Mapped, mapped_column


class Prompt(Base):
    __tablename__ = "prompt"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    name: Mapped[str] = mapped_column(String, nullable=False, unique=True)
    content: Mapped[str] = mapped_column(String, nullable=False)
