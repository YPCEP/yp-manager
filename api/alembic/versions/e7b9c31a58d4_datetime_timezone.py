"""Convert timestamp columns to timezone-aware (timestamptz).

Datetime columns were previously stored as "timestamp without time
zone" and populated with naive UTC datetimes. They now use "timestamp
with time zone" throughout.

Existing values are assumed to already be UTC, since the application
and its containers have consistently run in UTC, so they are converted
with `AT TIME ZONE 'UTC'`.

Revision ID: e7b9c31a58d4
Revises: c81d6f4a02b7
Create Date: 2026-02-27 12:00:00.000000

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

import app.db.models  # noqa: F401  (Registers all models on the metadata.)
from app.db.models.base import Base

# revision identifiers, used by Alembic.
revision: str = "e7b9c31a58d4"
down_revision: Union[str, Sequence[str], None] = "c81d6f4a02b7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _datetime_columns():
    """Find all columns defined as DateTime(timezone=True)."""
    for table in Base.metadata.tables.values():
        for column in table.columns:
            if isinstance(column.type, sa.DateTime) and column.type.timezone:
                yield table.name, column.name


def upgrade() -> None:
    """Convert naive timestamp columns to timestamptz, treating them as UTC."""
    for table_name, column_name in _datetime_columns():
        op.alter_column(
            table_name,
            column_name,
            existing_type=sa.DateTime(timezone=False),
            type_=sa.DateTime(timezone=True),
            postgresql_using=f"{column_name} AT TIME ZONE 'UTC'",
        )


def downgrade() -> None:
    """Convert timestamptz columns back to naive UTC timestamps."""
    for table_name, column_name in _datetime_columns():
        op.alter_column(
            table_name,
            column_name,
            existing_type=sa.DateTime(timezone=True),
            type_=sa.DateTime(timezone=False),
            postgresql_using=f"{column_name} AT TIME ZONE 'UTC'",
        )
