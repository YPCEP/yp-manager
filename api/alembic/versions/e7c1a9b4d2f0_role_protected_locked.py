"""Add protected and locked flags to the role table.

The `protected` flag marks roles that can never be deleted, so
registration forms that reference them cannot break. The `locked` flag
marks roles that can never be changed at all, including deletion. Both
flags are managed directly in the database and are not exposed as
mutable through the API.

Existing program roles are protected, since they may already be referenced by
registration forms. The built-in `admin` role is additionally locked and
granted the new `role_config` feature that gates role management.

Revision ID: e7c1a9b4d2f0
Revises: a1c9f2e4b7d8
Create Date: 2026-06-01 12:00:00.000000

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "e7c1a9b4d2f0"
down_revision: Union[str, Sequence[str], None] = "a1c9f2e4b7d8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add the protected and locked columns to the role table."""
    op.add_column(
        "role",
        sa.Column("protected", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "role",
        sa.Column("locked", sa.Boolean(), nullable=False, server_default=sa.false()),
    )

    # Existing roles are system roles that registration forms may reference.
    op.execute(
        "UPDATE role SET protected = true WHERE id IN ('admin', 'coach', 'youngprofessional', 'regionspecialist', 'regionfacilitator', 'programleader')"
    )

    # The admin role is locked and may manage roles.
    op.execute("UPDATE role SET locked = true WHERE id = 'admin'")
    op.execute("""
        UPDATE role
        SET features = array_append(features, 'role_config')
        WHERE id = 'admin' AND NOT features @> ARRAY['role_config'::varchar]
        """)


def downgrade() -> None:
    """Remove the protected and locked columns from the role table."""
    op.execute("""
        UPDATE role
        SET features = array_remove(features, 'role_config')
        WHERE id = 'admin'
        """)
    op.drop_column("role", "locked")
    op.drop_column("role", "protected")
