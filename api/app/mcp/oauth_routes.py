"""Web consent endpoints for the MCP OAuth flow.

The OAuth authorization endpoint hands the browser to the web UI, which
calls these endpoints to show the pending request and to record the user's
decision. The calls are same-origin, so the session cookie (``SameSite``
strict) is sent even though the initial cross-site navigation to the
authorization endpoint was not.
"""

import secrets
import time
from urllib.parse import urlparse

from app.db.data_utils import DataUtils
from app.db.models.oauth import OAuthAuthorizationCode as OAuthAuthorizationCodeRow
from app.db.repositories.oauth import OAuthRepository
from app.exceptions import NotFoundError, UnauthorizedError
from app.mcp.oauth import (
    AUTHORIZATION_CODE_LIFETIME,
    MCP_SCOPES,
    decode_authorization_request,
    mcp_issuer_url,
    mcp_resource_url,
)
from app.routers.dependencies import TokenDep
from fastapi import APIRouter
from mcp.server.auth.provider import construct_redirect_uri
from pydantic import BaseModel

router = APIRouter(prefix="/mcp", tags=["mcp"])


class AuthorizationRequestInfo(BaseModel):
    """Details of a pending authorization request, for the consent screen."""

    client_id: str
    client_name: str | None
    scopes: list[str]
    redirect_host: str


class ConsentBody(BaseModel):
    """The user's decision on a pending authorization request."""

    req: str
    approve: bool


class ConsentResult(BaseModel):
    """The URL the browser should navigate to after consenting or denying."""

    redirect_url: str


async def _require_user(token: str | None) -> str:
    """
    Resolve the signed-in user from the session cookie.

    :raises UnauthorizedError: If there is no valid session.
    """
    if not token:
        raise UnauthorizedError("Authentication required")

    return await DataUtils(token).subject_id


@router.get("/authorization-request")
async def authorization_request(req: str, token: TokenDep) -> AuthorizationRequestInfo:
    """Return the details of a pending authorization request for display."""
    await _require_user(token)

    data = decode_authorization_request(req)
    client = await OAuthRepository().get_client(data["client_id"])
    if client is None:
        raise NotFoundError("Unknown client")

    redirect_uri = data["redirect_uri"]
    return AuthorizationRequestInfo(
        client_id=client.client_id,
        client_name=client.client_name,
        scopes=data.get("scopes") or MCP_SCOPES,
        redirect_host=urlparse(redirect_uri).netloc,
    )


@router.post("/authorization-consent")
async def authorization_consent(body: ConsentBody, token: TokenDep) -> ConsentResult:
    """Record the user's decision and return where to send the browser next."""
    user_id = await _require_user(token)

    data = decode_authorization_request(body.req)
    client = await OAuthRepository().get_client(data["client_id"])
    if client is None:
        raise NotFoundError("Unknown client")

    redirect_uri = data["redirect_uri"]
    state = data.get("state")

    # Denial is reported to the client the same way the authorization
    # endpoint reports an access_denied error.
    if not body.approve:
        return ConsentResult(
            redirect_url=construct_redirect_uri(
                redirect_uri, error="access_denied", state=state
            )
        )

    code = secrets.token_urlsafe(32)
    row = OAuthAuthorizationCodeRow(
        code=code,
        client_id=client.client_id,
        subject=user_id,
        scopes=data.get("scopes") or MCP_SCOPES,
        code_challenge=data["code_challenge"],
        redirect_uri=redirect_uri,
        redirect_uri_provided_explicitly=data["redirect_uri_provided_explicitly"],
        resource=data.get("resource") or mcp_resource_url(),
        expires_at=time.time() + AUTHORIZATION_CODE_LIFETIME,
    )
    await OAuthRepository().save_authorization_code(row)

    return ConsentResult(
        redirect_url=construct_redirect_uri(
            redirect_uri, code=code, state=state, iss=mcp_issuer_url()
        )
    )
