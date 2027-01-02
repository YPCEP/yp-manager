"""Persistence for the MCP OAuth 2.1 authorization server.

MCP clients register dynamically (RFC 7591) and complete an authorization
code exchange with PKCE. Clients, pending authorization codes, and refresh
tokens are stored so the flow works across uvicorn workers; access tokens
are stateless session JWTs and are not stored here.
"""

from datetime import datetime

from app.db.models.base import Base
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column


class OAuthClient(Base):
    """A dynamically registered MCP client (RFC 7591)."""

    __tablename__ = "oauth_client"

    client_id: Mapped[str] = mapped_column(String, primary_key=True)
    client_secret: Mapped[str | None] = mapped_column(String, nullable=True)
    client_name: Mapped[str | None] = mapped_column(String, nullable=True)

    redirect_uris: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, default=list
    )
    grant_types: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    response_types: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, default=list
    )
    scope: Mapped[str | None] = mapped_column(String, nullable=True)
    token_endpoint_auth_method: Mapped[str | None] = mapped_column(
        String, nullable=True
    )
    application_type: Mapped[str | None] = mapped_column(String, nullable=True)

    client_id_issued_at: Mapped[int | None] = mapped_column(Integer, nullable=True)
    client_secret_expires_at: Mapped[int | None] = mapped_column(Integer, nullable=True)

    created_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class OAuthAuthorizationCode(Base):
    """A single-use authorization code created by the web consent screen."""

    __tablename__ = "oauth_authorization_code"

    code: Mapped[str] = mapped_column(String, primary_key=True)
    client_id: Mapped[str] = mapped_column(
        String,
        ForeignKey("oauth_client.client_id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    subject: Mapped[str] = mapped_column(
        String,
        ForeignKey("user.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )

    scopes: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    code_challenge: Mapped[str] = mapped_column(String, nullable=False)
    redirect_uri: Mapped[str] = mapped_column(String, nullable=False)
    redirect_uri_provided_explicitly: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    resource: Mapped[str | None] = mapped_column(String, nullable=True)
    expires_at: Mapped[float] = mapped_column(Float, nullable=False)

    created_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class OAuthRefreshToken(Base):
    """A refresh token bound to a client and the user that consented."""

    __tablename__ = "oauth_refresh_token"

    token: Mapped[str] = mapped_column(String, primary_key=True)
    client_id: Mapped[str] = mapped_column(
        String,
        ForeignKey("oauth_client.client_id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    subject: Mapped[str] = mapped_column(
        String,
        ForeignKey("user.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )

    scopes: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    resource: Mapped[str | None] = mapped_column(String, nullable=True)
    expires_at: Mapped[int | None] = mapped_column(Integer, nullable=True)
    revoked: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    created_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
