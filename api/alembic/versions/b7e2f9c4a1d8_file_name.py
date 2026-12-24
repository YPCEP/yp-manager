"""Add name column to file table.

Uploaded object keys are prefixed with a UUID, which pushes the original
filename off the screen. The new name column preserves the filename to
display in the UI, while downloads still use the uuid-based uri.

Existing rows are backfilled from their s3 key by dropping the
registration-data prefix and the UUID.

Revision ID: b7e2f9c4a1d8
Revises: a3f8c1d9e2b4
Create Date: 2026-12-20 12:00:00.000000

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import context, op

# revision identifiers, used by Alembic.
revision: str = "b7e2f9c4a1d8"
down_revision: Union[str, Sequence[str], None] = "a3f8c1d9e2b4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _column_exists(column_name: str) -> bool:
    """Check the database for a column, so create_all databases are a no-op."""
    inspector = sa.inspect(op.get_bind())
    columns = {column["name"] for column in inspector.get_columns("file")}
    return column_name in columns


def upgrade() -> None:
    """Add the name column and backfill it from the object key."""
    # Offline mode cannot inspect the database, so assume the column is missing.
    if context.is_offline_mode() or not _column_exists("name"):
        op.add_column("file", sa.Column("name", sa.String(), nullable=True))

    # Recover the filename from the key by dropping the registration-data
    # prefix and the 16-character uid. Keys in another shape fall back to
    # everything after the last slash.
    op.execute(
        """
        UPDATE file
        SET name = CASE
            WHEN s3_key ~ '^registration-data/[0-9a-f]{16}-'
                THEN regexp_replace(s3_key, '^registration-data/[0-9a-f]{16}-', '')
            ELSE regexp_replace(s3_key, '^.*/', '')
        END
        WHERE name IS NULL AND s3_key IS NOT NULL
        """
    )


def downgrade() -> None:
    """Remove the name column from the file table."""
    op.drop_column("file", "name")
