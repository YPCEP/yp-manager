"""Set ON DELETE actions on foreign key constraints.

Foreign keys previously had no ON DELETE behavior, which made
deleting users or registrations fail whenever dependent rows
existed (comments, chats, files, ...). The constraints are now
recreated with explicit actions:

- Rows owned by a user or registration cascade with them.
- References meant to survive deletion (comment authors, file
  uploaders, activity assigners) are set to NULL.
- Role references keep the restrictive default.

Note that cascading a registration also removes its files from the
database; cleaning up the corresponding storage objects is left to the
file purge job.

This migration is idempotent: constraints already matching the models
are left untouched.

Revision ID: f0a8d2c64e91
Revises: b2c7e54a91d3
Create Date: 2026-02-27 12:00:00.000000

"""

from typing import Sequence, Union

import app.db.models  # noqa: F401  (Registers all models on the metadata.)
import sqlalchemy as sa
from alembic import context, op
from app.db.models.base import Base

# revision identifiers, used by Alembic.
revision: str = "f0a8d2c64e91"
down_revision: Union[str, Sequence[str], None] = "b2c7e54a91d3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _desired_actions():
    """Yield (table, constrained column, referred table, referred column, action)."""
    for table in Base.metadata.tables.values():
        for constraint in table.constraints:
            if not isinstance(constraint, sa.ForeignKeyConstraint):
                continue
            for element in constraint.elements:
                yield (
                    table.name,
                    element.parent.name,
                    constraint.referred_table.name,
                    element.column.name,
                    element.ondelete,
                )


def _existing_constraint(bind, table_name, column_name, referred_table):
    """
    Find the current foreign key on the column.

    Offline mode cannot inspect, so it always assumes a rewrite is
    needed with a deterministic name.
    """
    if context.is_offline_mode():
        return {
            "name": f"fk_{table_name}_{column_name}_{referred_table}",
            "ondelete": None,
        }

    inspector = sa.inspect(bind)
    for fk in inspector.get_foreign_keys(table_name):
        if fk["referred_table"] == referred_table and fk["constrained_columns"] == [
            column_name
        ]:
            return fk
    return None


def upgrade() -> None:
    """Recreate foreign key constraints with their ON DELETE actions."""
    # Comment authors are anonymized on account deletion, so the
    # column must accept NULL.
    op.alter_column("comment", "commenter_id", existing_type=sa.String(), nullable=True)

    bind = op.get_bind()

    for (
        table_name,
        column_name,
        referred_table,
        referred_column,
        action,
    ) in _desired_actions():
        current = _existing_constraint(bind, table_name, column_name, referred_table)
        if current is None:
            continue
        if (current.get("ondelete") or None) == (action or None):
            # Already up to date.
            continue

        name = current["name"]
        op.drop_constraint(name, table_name, type_="foreignkey")
        op.create_foreign_key(
            name,
            table_name,
            referred_table,
            [column_name],
            [referred_column],
            ondelete=action,
        )


def downgrade() -> None:
    """
    Remove the ON DELETE actions, restoring the restrictive default.

    Restoring NOT NULL on commenter_id fails if any comments were
    anonymized since upgrading, which is acceptable for a downgrade.
    """
    bind = op.get_bind()

    for (
        table_name,
        column_name,
        referred_table,
        referred_column,
        action,
    ) in _desired_actions():
        if action is None:
            continue
        # The invitation constraints had CASCADE before this migration.
        if table_name == "invitation":
            continue

        current = _existing_constraint(bind, table_name, column_name, referred_table)
        if current is None:
            continue
        if not current.get("ondelete"):
            continue

        name = current["name"]
        op.drop_constraint(name, table_name, type_="foreignkey")
        op.create_foreign_key(
            name,
            table_name,
            referred_table,
            [column_name],
            [referred_column],
        )

    # commenter_id was made nullable together with its SET NULL action.
    op.alter_column(
        "comment", "commenter_id", existing_type=sa.String(), nullable=False
    )
