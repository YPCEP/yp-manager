"""Bearer-token authentication for the MCP server.

MCP clients authenticate with the same session JWT the web application
issues, sent as ``Authorization: Bearer <token>``. The transport validates
the token before dispatching a request, so unauthenticated clients are
rejected with a ``401`` challenge and never reach a tool.
"""

from app.db.data_utils import DataUtils
from app.exceptions import AppException
from mcp.server.auth.provider import AccessToken, TokenVerifier


class SessionTokenVerifier(TokenVerifier):
    """Verify session JWTs issued by the application."""

    async def verify_token(self, token: str) -> AccessToken | None:
        """
        Validate a session token and describe its principal.

        Returns ``None`` for any token that is missing, malformed, or
        expired, which the transport reports as an authentication failure.
        """
        try:
            user_id = await DataUtils(token).subject_id
        except AppException:
            return None

        return AccessToken(
            token=token,
            client_id=user_id,
            scopes=["assistant"],
            subject=user_id,
        )
