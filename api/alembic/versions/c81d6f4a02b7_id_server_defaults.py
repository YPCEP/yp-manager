"""Set primary key server defaults to gen_random_uuid().

ID columns were previously populated client-side with a truncated UUID
by SQLAlchemy. They now use Postgres' built-in gen_random_uuid()
function as a server default. Postgres coerces the returned uuid value
to the varchar column via its assignment cast.

This migration is required for existing databases, since the old
defaults were client-side only and do not exist at the database level.
It is safe to run on databases created with create_all, which already
include the new defaults, because setting the same default again is a
no-op.

Revision ID: c81d6f4a02b7
Revises: 4b2a299a379f
Create Date: 2026-02-27 12:00:00.000000

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy import func

import app.db.models  # noqa: F401  (Registers all models on the metadata.)
from app.db.models.base import Base

# revision identifiers, used by Alembic.
revision: str = "c81d6f4a02b7"
down_revision: Union[str, Sequence[str], None] = "4b2a299a379f"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _id_columns_with_uuid_default():
    """Find all primary key columns that use gen_random_uuid() defaults."""
    for table in Base.metadata.tables.values():
        for column in table.primary_key.columns:
            if column.server_default is None:
                continue
            if "gen_random_uuid" in str(column.server_default.arg):
                yield table.name, column.name


def upgrade() -> None:
    """Add the gen_random_uuid() server defaults to all ID columns."""
    for table_name, column_name in _id_columns_with_uuid_default():
        op.alter_column(
            table_name,
            column_name,
            existing_type=sa.String(),
            server_default=func.gen_random_uuid(),
        )


def downgrade() -> None:
    """Remove the gen_random_uuid() server defaults."""
    for table_name, column_name in _id_columns_with_uuid_default():
        op.alter_column(
            table_name,
            column_name,
            existing_type=sa.String(),
            server_default=None,
        )
