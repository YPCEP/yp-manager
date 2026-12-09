"""Add the audit logging tables.

Adds ``auditlog`` for immutable event records and ``loguserlink`` to
associate a log row with the user that produced it. Keeping the user
association in a separate table lets logs be pseudonymized by removing
links without discarding the events themselves.

The ``loguserlink.log_id`` column intentionally has no foreign key so
the link table can be managed and purged independently of the log.

Revision ID: 3f8a1c2d9b4e
Revises: e7c1a9b4d2f0
Create Date: 2026-06-08 12:00:00.000000

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "3f8a1c2d9b4e"
down_revision: Union[str, Sequence[str], None] = "e7c1a9b4d2f0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create the audit log and user link tables."""
    op.create_table(
        "auditlog",
        sa.Column(
            "id",
            sa.String(),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column(
            "timestamp",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("role_id", sa.String(), nullable=False),
        sa.Column("target_type", sa.String(), nullable=False),
        sa.Column("target_id", sa.String(), nullable=False),
        sa.Column("service_id", sa.String(), nullable=True),
        sa.Column("action", sa.String(), nullable=False),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("change", postgresql.JSONB(), nullable=True),
        sa.ForeignKeyConstraint(["role_id"], ["role.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_auditlog_timestamp", "auditlog", ["timestamp"])
    op.create_index("ix_auditlog_role_id", "auditlog", ["role_id"])
    op.create_index("ix_auditlog_target", "auditlog", ["target_type", "target_id"])

    op.create_table(
        "loguserlink",
        sa.Column(
            "id",
            sa.String(),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("log_type", sa.String(), nullable=False),
        sa.Column("log_id", sa.String(), nullable=False),
        sa.Column("user_id", sa.String(), nullable=False),
        sa.Column("net_ip", sa.String(), nullable=True),
        sa.Column("net_user_agent", sa.String(), nullable=True),
        sa.Column(
            "metadata",
            postgresql.JSONB(),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["user.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_loguserlink_log_type", "loguserlink", ["log_type"])
    op.create_index("ix_loguserlink_log_id", "loguserlink", ["log_id"])
    op.create_index("ix_loguserlink_user_id", "loguserlink", ["user_id"])


def downgrade() -> None:
    """Drop the audit log and user link tables."""
    op.drop_index("ix_loguserlink_user_id", table_name="loguserlink")
    op.drop_index("ix_loguserlink_log_id", table_name="loguserlink")
    op.drop_index("ix_loguserlink_log_type", table_name="loguserlink")
    op.drop_table("loguserlink")

    op.drop_index("ix_auditlog_target", table_name="auditlog")
    op.drop_index("ix_auditlog_role_id", table_name="auditlog")
    op.drop_index("ix_auditlog_timestamp", table_name="auditlog")
    op.drop_table("auditlog")
