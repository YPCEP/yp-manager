"""Add notification_date to the registration table.

The external registration app inserts registrations directly into the
database, so the new registration alert is now sent by a cron job. The
notification_date column records when that alert was sent, so the job
does not send it again.

Existing registrations were created by the removed registration
endpoint, which sent the alert immediately, so they are backfilled with
their created date to avoid re-alerting.

Revision ID: a3f8c1d9e2b4
Revises: e7c1a9b4d2f0
Create Date: 2026-12-15 12:00:00.000000

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import context, op

# revision identifiers, used by Alembic.
revision: str = "a3f8c1d9e2b4"
down_revision: Union[str, Sequence[str], None] = "e7c1a9b4d2f0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _column_exists(column_name: str) -> bool:
    """Check the database for a column, so create_all databases are a no-op."""
    inspector = sa.inspect(op.get_bind())
    columns = {column["name"] for column in inspector.get_columns("registration")}
    return column_name in columns


def upgrade() -> None:
    """Add the notification_date column and backfill existing rows."""
    # Offline mode cannot inspect the database, so assume the column is missing.
    if context.is_offline_mode() or not _column_exists("notification_date"):
        op.add_column(
            "registration",
            sa.Column("notification_date", sa.DateTime(timezone=True), nullable=True),
        )

    # Existing registrations were created by the old form endpoint, which
    # sent the alert immediately, so mark them as already notified.
    op.execute(
        "UPDATE registration SET notification_date = created_date WHERE notification_date IS NULL"
    )


def downgrade() -> None:
    """Remove the notification_date column from the registration table."""
    op.drop_column("registration", "notification_date")
