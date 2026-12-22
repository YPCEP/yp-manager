"""Data access for the MCP OAuth 2.1 authorization server.

The OAuth endpoints run without a user session, so unlike the other
repositories this one does not require a token and does not audit log.
The provider and the consent routes are the only callers.
"""

import time

from app.db.models.oauth import (
    OAuthAuthorizationCode,
    OAuthClient,
    OAuthRefreshToken,
)
from app.shared.db import DBCore
from sqlalchemy import and_, delete, or_, select


class OAuthRepository(DBCore):
    """Reads and writes the OAuth tables backing the MCP server."""

    async def get_client(self, client_id: str) -> OAuthClient | None:
        """Load a registered client by its client ID."""
        async with self.session() as session:
            stmt = select(OAuthClient).where(OAuthClient.client_id == client_id)
            return await session.scalar(stmt)

    async def save_client(self, client: OAuthClient) -> None:
        """Persist a newly registered client."""
        async with self.session() as session:
            session.add(client)
            await session.commit()

    async def save_authorization_code(self, code: OAuthAuthorizationCode) -> None:
        """Persist an authorization code issued by the consent screen."""
        async with self.session() as session:
            session.add(code)
            await session.commit()

    async def get_authorization_code(self, code: str) -> OAuthAuthorizationCode | None:
        """Load an authorization code by its value."""
        async with self.session() as session:
            return await session.get(OAuthAuthorizationCode, code)

    async def delete_authorization_code(self, code: str) -> None:
        """Delete an authorization code once it has been exchanged."""
        async with self.session() as session:
            row = await session.get(OAuthAuthorizationCode, code)
            if row is not None:
                await session.delete(row)
                await session.commit()

    async def save_refresh_token(self, token: OAuthRefreshToken) -> None:
        """Persist a refresh token."""
        async with self.session() as session:
            session.add(token)
            await session.commit()

    async def get_refresh_token(self, token: str) -> OAuthRefreshToken | None:
        """Load a refresh token by its value."""
        async with self.session() as session:
            return await session.get(OAuthRefreshToken, token)

    async def delete_refresh_token(self, token: str) -> None:
        """Delete a refresh token, used when rotating or revoking it."""
        async with self.session() as session:
            row = await session.get(OAuthRefreshToken, token)
            if row is not None:
                await session.delete(row)
                await session.commit()

    async def purge_expired(self) -> None:
        """Delete expired authorization codes and revoked or expired tokens."""
        now = time.time()
        async with self.session() as session:
            await session.execute(
                delete(OAuthAuthorizationCode).where(
                    OAuthAuthorizationCode.expires_at < now
                )
            )
            await session.execute(
                delete(OAuthRefreshToken).where(
                    or_(
                        OAuthRefreshToken.revoked.is_(True),
                        and_(
                            OAuthRefreshToken.expires_at.is_not(None),
                            OAuthRefreshToken.expires_at < int(now),
                        ),
                    )
                )
            )
            await session.commit()
