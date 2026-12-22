"""Add the MCP OAuth authorization server tables.

The MCP server now lets external clients authenticate through a web
consent flow. Dynamically registered clients, single-use authorization
codes, and refresh tokens are persisted so the flow works across workers.

Revision ID: b7d4e91c2a63
Revises: b7e2f9c4a1d8
Create Date: 2026-02-11 12:00:00.000000

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import context, op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "b7d4e91c2a63"
down_revision: Union[str, Sequence[str], None] = "b7e2f9c4a1d8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _table_exists(table_name: str) -> bool:
    """Check the database for a table, so create_all databases are a no-op."""
    inspector = sa.inspect(op.get_bind())
    return table_name in inspector.get_table_names()


def _index_exists(table_name: str, index_name: str) -> bool:
    """Check the database for an index on a table."""
    inspector = sa.inspect(op.get_bind())
    indexes = {index["name"] for index in inspector.get_indexes(table_name)}
    return index_name in indexes


def upgrade() -> None:
    """Create the OAuth client, authorization code, and refresh token tables."""
    # Offline mode cannot inspect the database, so assume nothing exists.
    if context.is_offline_mode() or not _table_exists("oauth_client"):
        op.create_table(
            "oauth_client",
            sa.Column("client_id", sa.String(), nullable=False),
            sa.Column("client_secret", sa.String(), nullable=True),
            sa.Column("client_name", sa.String(), nullable=True),
            sa.Column("redirect_uris", postgresql.JSONB(), nullable=False),
            sa.Column("grant_types", postgresql.JSONB(), nullable=False),
            sa.Column("response_types", postgresql.JSONB(), nullable=False),
            sa.Column("scope", sa.String(), nullable=True),
            sa.Column("token_endpoint_auth_method", sa.String(), nullable=True),
            sa.Column("application_type", sa.String(), nullable=True),
            sa.Column("client_id_issued_at", sa.Integer(), nullable=True),
            sa.Column("client_secret_expires_at", sa.Integer(), nullable=True),
            sa.Column(
                "created_date",
                sa.DateTime(timezone=True),
                server_default=sa.func.now(),
                nullable=False,
            ),
            sa.PrimaryKeyConstraint("client_id"),
        )

    if context.is_offline_mode() or not _table_exists("oauth_authorization_code"):
        op.create_table(
            "oauth_authorization_code",
            sa.Column("code", sa.String(), nullable=False),
            sa.Column("client_id", sa.String(), nullable=False),
            sa.Column("subject", sa.String(), nullable=False),
            sa.Column("scopes", postgresql.JSONB(), nullable=False),
            sa.Column("code_challenge", sa.String(), nullable=False),
            sa.Column("redirect_uri", sa.String(), nullable=False),
            sa.Column(
                "redirect_uri_provided_explicitly", sa.Boolean(), nullable=False
            ),
            sa.Column("resource", sa.String(), nullable=True),
            sa.Column("expires_at", sa.Float(), nullable=False),
            sa.Column(
                "created_date",
                sa.DateTime(timezone=True),
                server_default=sa.func.now(),
                nullable=False,
            ),
            sa.ForeignKeyConstraint(
                ["client_id"], ["oauth_client.client_id"], ondelete="CASCADE"
            ),
            sa.ForeignKeyConstraint(["subject"], ["user.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("code"),
        )
        op.create_index(
            "ix_oauth_authorization_code_client_id",
            "oauth_authorization_code",
            ["client_id"],
        )
        op.create_index(
            "ix_oauth_authorization_code_subject",
            "oauth_authorization_code",
            ["subject"],
        )
    else:
        # A create_all database already has the indexes declared on the model.
        if not _index_exists(
            "oauth_authorization_code", "ix_oauth_authorization_code_client_id"
        ):
            op.create_index(
                "ix_oauth_authorization_code_client_id",
                "oauth_authorization_code",
                ["client_id"],
            )
        if not _index_exists(
            "oauth_authorization_code", "ix_oauth_authorization_code_subject"
        ):
            op.create_index(
                "ix_oauth_authorization_code_subject",
                "oauth_authorization_code",
                ["subject"],
            )

    if context.is_offline_mode() or not _table_exists("oauth_refresh_token"):
        op.create_table(
            "oauth_refresh_token",
            sa.Column("token", sa.String(), nullable=False),
            sa.Column("client_id", sa.String(), nullable=False),
            sa.Column("subject", sa.String(), nullable=False),
            sa.Column("scopes", postgresql.JSONB(), nullable=False),
            sa.Column("resource", sa.String(), nullable=True),
            sa.Column("expires_at", sa.Integer(), nullable=True),
            sa.Column("revoked", sa.Boolean(), nullable=False),
            sa.Column(
                "created_date",
                sa.DateTime(timezone=True),
                server_default=sa.func.now(),
                nullable=False,
            ),
            sa.ForeignKeyConstraint(
                ["client_id"], ["oauth_client.client_id"], ondelete="CASCADE"
            ),
            sa.ForeignKeyConstraint(["subject"], ["user.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("token"),
        )
        op.create_index(
            "ix_oauth_refresh_token_client_id", "oauth_refresh_token", ["client_id"]
        )
        op.create_index(
            "ix_oauth_refresh_token_subject", "oauth_refresh_token", ["subject"]
        )
    else:
        # A create_all database already has the indexes declared on the model.
        if not _index_exists("oauth_refresh_token", "ix_oauth_refresh_token_client_id"):
            op.create_index(
                "ix_oauth_refresh_token_client_id",
                "oauth_refresh_token",
                ["client_id"],
            )
        if not _index_exists("oauth_refresh_token", "ix_oauth_refresh_token_subject"):
            op.create_index(
                "ix_oauth_refresh_token_subject", "oauth_refresh_token", ["subject"]
            )


def downgrade() -> None:
    """Drop the MCP OAuth tables and their indexes."""
    op.drop_table("oauth_refresh_token")
    op.drop_table("oauth_authorization_code")
    op.drop_table("oauth_client")
