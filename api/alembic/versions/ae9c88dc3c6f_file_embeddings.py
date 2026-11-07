"""Add embeddings column to file table.

Revision ID: ae9c88dc3c6f
Revises: f0a8d2c64e91
Create Date: 2026-10-16 12:00:00.000000

"""

from typing import Sequence, Union

from alembic import op
import pgvector.sqlalchemy
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "ae9c88dc3c6f"
down_revision: Union[str, Sequence[str], None] = "f0a8d2c64e91"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add embeddings vector column to file table."""
    op.execute("create extension if not exists vector")
    op.add_column(
        "file",
        sa.Column(
            "embeddings",
            pgvector.sqlalchemy.Vector(),
            nullable=True,
        ),
    )


def downgrade() -> None:
    """Remove embeddings vector column from file table."""
    op.drop_column("file", "embeddings")
