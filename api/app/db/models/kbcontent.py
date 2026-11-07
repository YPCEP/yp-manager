from app.db.models.base import Base
from pgvector.sqlalchemy import Vector
from sqlalchemy import String, func
from sqlalchemy.orm import Mapped, mapped_column


class KBContent(Base):
    __tablename__ = "kbcontent"

    id: Mapped[str] = mapped_column(
        String, primary_key=True, server_default=func.gen_random_uuid()
    )
    title: Mapped[str] = mapped_column(String, nullable=False)
    description: Mapped[str] = mapped_column(String, nullable=False)
    embedding: Mapped[list] = mapped_column(Vector(), nullable=True)
