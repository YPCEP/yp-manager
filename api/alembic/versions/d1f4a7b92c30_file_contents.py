"""Add contents column to file table.

Revision ID: d1f4a7b92c30
Revises: ae9c88dc3c6f
Create Date: 2026-10-16 12:30:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "d1f4a7b92c30"
down_revision: Union[str, Sequence[str], None] = "ae9c88dc3c6f"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add contents text column to file table."""
    op.add_column(
        "file",
        sa.Column("contents", sa.Text(), nullable=True),
    )


def downgrade() -> None:
    """Remove contents text column from file table."""
    op.drop_column("file", "contents")
