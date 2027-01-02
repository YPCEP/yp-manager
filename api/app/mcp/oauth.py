"""OAuth 2.1 authorization server for the MCP server.

MCP clients register dynamically and complete an authorization code flow
with PKCE. The browser is handed off to the web consent screen, where the
signed-in user approves the client; the client then exchanges the resulting
code for a short-lived access token and a refresh token.

Access tokens are stateless session JWTs carrying the MCP claims, so the
in-app tools can read the caller's identity with the existing ``DataUtils``.
Client registrations, authorization codes, and refresh tokens are stored in
the database so the flow works across uvicorn workers.
"""

import secrets
import time
from datetime import UTC, datetime, timedelta
from typing import Any
from urllib.parse import quote

import jwt
from app.config import settings
from app.db.models.oauth import OAuthClient as OAuthClientRow
from app.db.models.oauth import OAuthRefreshToken as OAuthRefreshTokenRow
from app.db.repositories.oauth import OAuthRepository
from app.exceptions import BadRequestError
from mcp.server.auth.provider import (
    AccessToken,
    AuthorizationCode,
    AuthorizationParams,
    OAuthAuthorizationServerProvider,
    RefreshToken,
    TokenError,
)
from mcp.shared.auth import OAuthClientInformationFull, OAuthToken

# Scopes every MCP access token carries.
MCP_SCOPES = ["assistant"]

AUTHORIZATION_REQUEST_LIFETIME = 600  # Seconds.
AUTHORIZATION_CODE_LIFETIME = 600  # Seconds.
ACCESS_TOKEN_LIFETIME = 3600  # Seconds.
REFRESH_TOKEN_LIFETIME = 60 * 60 * 24 * 30  # Seconds.

SESSION_KEY = settings.session_key


def mcp_public_base() -> str:
    """The public origin that serves both the UI and the proxied API."""
    return (settings.url_root or "http://localhost").rstrip("/")


def mcp_issuer_url() -> str:
    """The public OAuth issuer URL for the MCP server."""
    return f"{mcp_public_base()}/api/mcp"


def mcp_resource_url() -> str:
    """The public resource URL that identifies the MCP server."""
    return mcp_issuer_url()


def encode_authorization_request(
    client: OAuthClientInformationFull, params: AuthorizationParams
) -> str:
    """
    Encode a pending authorization request as a short-lived signed token.

    Passing the request through the browser keeps the consent flow stateless
    on the API side; the token is signed with the session key and expires
    quickly, and the consent screen refuses it if it has been tampered with.
    """
    data: dict[str, Any] = {
        "client_id": client.client_id,
        "client_name": client.client_name,
        "redirect_uri": str(params.redirect_uri),
        "redirect_uri_provided_explicitly": params.redirect_uri_provided_explicitly,
        "code_challenge": params.code_challenge,
        "state": params.state,
        "scopes": params.scopes,
        "resource": params.resource,
        "exp": datetime.now(UTC) + timedelta(seconds=AUTHORIZATION_REQUEST_LIFETIME),
    }
    return jwt.encode(data, key=SESSION_KEY, algorithm="HS256")


def decode_authorization_request(token: str) -> dict[str, Any]:
    """
    Decode a pending authorization request.

    :raises BadRequestError: If the request is missing, malformed, or expired.
    """
    try:
        return jwt.decode(token, key=SESSION_KEY, algorithms=["HS256"])
    except jwt.exceptions.ExpiredSignatureError:
        raise BadRequestError("This authorization request has expired.")
    except jwt.exceptions.PyJWTError:
        raise BadRequestError("This authorization request is invalid.")


def create_access_token(
    user_id: str, client_id: str, scopes: list[str], resource: str
) -> str:
    """Mint a stateless access token for the MCP server."""
    data = {
        "user_id": user_id,
        "mcp_client_id": client_id,
        "mcp_scopes": scopes,
        "mcp_resource": resource,
        "exp": datetime.now(UTC) + timedelta(seconds=ACCESS_TOKEN_LIFETIME),
    }
    return jwt.encode(data, key=SESSION_KEY, algorithm="HS256")


class DatabaseOAuthProvider(
    OAuthAuthorizationServerProvider[AuthorizationCode, RefreshToken, AccessToken]
):
    """Authorization server provider backed by the application database."""

    async def get_client(self, client_id: str) -> OAuthClientInformationFull | None:
        row = await OAuthRepository().get_client(client_id)
        if row is None:
            return None

        return OAuthClientInformationFull(
            client_id=row.client_id,
            client_secret=row.client_secret,
            client_name=row.client_name,
            redirect_uris=row.redirect_uris,
            grant_types=row.grant_types,
            response_types=row.response_types,
            scope=row.scope,
            token_endpoint_auth_method=row.token_endpoint_auth_method,
            application_type=row.application_type,
            client_id_issued_at=row.client_id_issued_at,
            client_secret_expires_at=row.client_secret_expires_at,
        )

    async def register_client(self, client_info: OAuthClientInformationFull) -> None:
        row = OAuthClientRow(
            client_id=client_info.client_id,
            client_secret=client_info.client_secret,
            client_name=client_info.client_name,
            redirect_uris=[str(uri) for uri in client_info.redirect_uris or []],
            grant_types=list(client_info.grant_types),
            response_types=list(client_info.response_types),
            scope=client_info.scope,
            token_endpoint_auth_method=client_info.token_endpoint_auth_method,
            application_type=client_info.application_type,
            client_id_issued_at=client_info.client_id_issued_at,
            client_secret_expires_at=client_info.client_secret_expires_at,
        )
        await OAuthRepository().save_client(row)

    async def authorize(
        self, client: OAuthClientInformationFull, params: AuthorizationParams
    ) -> str:
        # The consent screen lives in the web UI; the signed request travels
        # with the redirect and is verified before an authorization code is
        # created.
        request = encode_authorization_request(client, params)
        return f"{mcp_public_base()}/mcp/authorize?req={quote(request)}"

    async def load_authorization_code(
        self, client: OAuthClientInformationFull, authorization_code: str
    ) -> AuthorizationCode | None:
        row = await OAuthRepository().get_authorization_code(authorization_code)
        if row is None or row.client_id != client.client_id:
            return None

        return AuthorizationCode(
            code=row.code,
            scopes=row.scopes,
            expires_at=row.expires_at,
            client_id=row.client_id,
            code_challenge=row.code_challenge,
            redirect_uri=row.redirect_uri,
            redirect_uri_provided_explicitly=row.redirect_uri_provided_explicitly,
            resource=row.resource,
            subject=row.subject,
        )

    async def exchange_authorization_code(
        self, client: OAuthClientInformationFull, authorization_code: AuthorizationCode
    ) -> OAuthToken:
        repo = OAuthRepository()
        # Authorization codes are single use.
        await repo.delete_authorization_code(authorization_code.code)

        return await self._issue_tokens(
            repo,
            client,
            subject=authorization_code.subject or "",
            scopes=authorization_code.scopes,
            resource=authorization_code.resource,
        )

    async def load_refresh_token(
        self, client: OAuthClientInformationFull, refresh_token: str
    ) -> RefreshToken | None:
        row = await OAuthRepository().get_refresh_token(refresh_token)
        if row is None or row.client_id != client.client_id or row.revoked:
            return None

        return RefreshToken(
            token=row.token,
            client_id=row.client_id,
            scopes=row.scopes,
            expires_at=row.expires_at,
            resource=row.resource,
            subject=row.subject,
        )

    async def exchange_refresh_token(
        self,
        client: OAuthClientInformationFull,
        refresh_token: RefreshToken,
        scopes: list[str],
    ) -> OAuthToken:
        repo = OAuthRepository()
        # Rotate the refresh token so a leaked one cannot be reused.
        await repo.delete_refresh_token(refresh_token.token)

        return await self._issue_tokens(
            repo,
            client,
            subject=refresh_token.subject or "",
            scopes=scopes,
            resource=refresh_token.resource,
        )

    async def load_access_token(self, token: str) -> AccessToken | None:
        """
        Validate an MCP access token.

        Only tokens minted for the MCP flow carry the client claim; a web
        session token is rejected here so it cannot be replayed as an MCP
        bearer token.
        """
        try:
            data = jwt.decode(token, key=SESSION_KEY, algorithms=["HS256"])
        except jwt.exceptions.PyJWTError:
            return None

        client_id = data.get("mcp_client_id")
        user_id = data.get("user_id")
        if not client_id or not user_id:
            return None

        return AccessToken(
            token=token,
            client_id=client_id,
            scopes=data.get("mcp_scopes") or [],
            expires_at=data.get("exp"),
            resource=data.get("mcp_resource"),
            subject=user_id,
        )

    async def revoke_token(self, token: AccessToken | RefreshToken) -> None:
        # Access tokens are stateless, so only refresh tokens can be revoked.
        if isinstance(token, RefreshToken):
            await OAuthRepository().delete_refresh_token(token.token)

    async def _issue_tokens(
        self,
        repo: OAuthRepository,
        client: OAuthClientInformationFull,
        subject: str,
        scopes: list[str],
        resource: str | None,
    ) -> OAuthToken:
        """Mint an access token and store a fresh refresh token."""
        if not subject:
            raise TokenError(
                error="invalid_grant", error_description="Missing resource owner"
            )

        scopes = scopes or MCP_SCOPES
        resource = resource or mcp_resource_url()

        refresh_token = secrets.token_urlsafe(32)
        row = OAuthRefreshTokenRow(
            token=refresh_token,
            client_id=client.client_id,
            subject=subject,
            scopes=scopes,
            resource=resource,
            expires_at=int(time.time()) + REFRESH_TOKEN_LIFETIME,
        )
        await repo.save_refresh_token(row)

        return OAuthToken(
            access_token=create_access_token(
                user_id=subject,
                client_id=client.client_id,
                scopes=scopes,
                resource=resource,
            ),
            token_type="Bearer",
            expires_in=ACCESS_TOKEN_LIFETIME,
            scope=" ".join(scopes),
            refresh_token=refresh_token,
        )
