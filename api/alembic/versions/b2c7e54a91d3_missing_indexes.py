"""Add missing foreign key and search indexes.

Foreign key columns did not have indexes, since Postgres does not
create them automatically. This hurt join and lookup performance on
every authorization query.

Also adds GIN indexes for registration search: one on the tsvector
search column, and one trigram index on the JSONB data payload cast to
text for similarity searches. The latter requires the pg_trgm
extension, which is created if missing.

Indexes that already exist on the database are skipped, so this is a
no-op on databases created with create_all after the models were
updated.

Revision ID: b2c7e54a91d3
Revises: e7b9c31a58d4
Create Date: 2026-02-27 12:00:00.000000

"""

from typing import Sequence, Union

import app.db.models  # noqa: F401  (Registers all models on the metadata.)
import sqlalchemy as sa
from alembic import context, op
from app.db.models.base import Base

# revision identifiers, used by Alembic.
revision: str = "b2c7e54a91d3"
down_revision: Union[str, Sequence[str], None] = "e7b9c31a58d4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# Indexes that existed before this migration and must not be dropped.
PRE_EXISTING_INDEXES = ["ix_invitation_email", "ix_matchcache_target_id"]


def _existing_index_names(bind, offline_all: bool = False) -> set[str]:
    """Get all index names currently on the database.

    Offline mode cannot inspect the database. For upgrades, assume
    nothing exists so the SQL includes every index. For downgrades,
    assume all model indexes exist so every drop is emitted.
    """
    if context.is_offline_mode():
        if not offline_all:
            return set()
        return {index.name for _, index in _metadata_indexes()}

    inspector = sa.inspect(bind)
    names: set[str] = set()
    for table in Base.metadata.tables.values():
        names |= {index["name"] for index in inspector.get_indexes(table.name)}
    return names


def _metadata_indexes():
    """Yield (table_name, index) for every index defined on the models."""
    for table in Base.metadata.tables.values():
        for index in table.indexes:
            yield table.name, index


def _index_kwargs(index: sa.Index) -> dict:
    """Extract dialect options (like the GIN access method) from a metadata index."""
    kwargs = {}
    using = index.dialect_options["postgresql"].get("using")
    if using:
        kwargs["postgresql_using"] = using
    return kwargs


def upgrade() -> None:
    """Create all indexes defined in the models that are missing."""
    op.execute("create extension if not exists pg_trgm")

    existing = _existing_index_names(op.get_bind())
    for table_name, index in _metadata_indexes():
        if index.name in existing:
            continue

        op.create_index(
            index.name,
            table_name,
            list(index.expressions),
            unique=index.unique,
            **_index_kwargs(index),
        )


def downgrade() -> None:
    """Drop the indexes created by this migration."""
    existing = _existing_index_names(op.get_bind(), offline_all=True)

    for table_name, index in _metadata_indexes():
        if index.name in existing and index.name not in PRE_EXISTING_INDEXES:
            op.drop_index(index.name, table_name=table_name)
