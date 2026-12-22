"""Builds the authenticated MCP server for the assistant tools."""

import asyncio

from app.config import settings
from app.mcp.auth import SessionTokenVerifier
from app.mcp.tools import register_tools
from app.services.ai.prompts import get_prompt
from mcp.server.auth.settings import AuthSettings
from mcp.server.mcpserver import MCPServer
from mcp.server.transport_security import TransportSecuritySettings
from starlette.types import ASGIApp, Receive, Scope, Send

# Path the MCP app is mounted at on the API application.
MCP_MOUNT_PATH = "/mcp"


def create_mcp_server() -> MCPServer:
    """Create the MCP server with its tools and authentication configured."""

    instructions = asyncio.run(
        get_prompt(
            [
                "program-description",
                "ai-main",
                "general-main",
                "knowledge",
                "matcher-main",
            ]
        )
    )

    server = MCPServer(
        name="yp-manager",
        title="YP Manager Assistant",
        instructions=instructions,
        version="1.0.0",
        # Leave logging configuration to the application.
        log_level=None,
        auth=AuthSettings(
            issuer_url=settings.url_root or "http://localhost",
            resource_server_url=None,
            validate_token_resource=False,
        ),
        token_verifier=SessionTokenVerifier(),
    )
    register_tools(server)
    return server


mcp_server = create_mcp_server()

# The server runs statelessly so that any worker process can serve any
# request, which matters behind nginx and multiple uvicorn workers.
# DNS rebinding protection is disabled because nginx already enforces the
# Host header and clients authenticate with a bearer token they must
# obtain out of band, not an ambient cookie.
mcp_app = mcp_server.streamable_http_app(
    streamable_http_path="/",
    stateless_http=True,
    transport_security=TransportSecuritySettings(enable_dns_rebinding_protection=False),
)


class MCPPathMiddleware:
    """
    Serve the MCP app at ``/mcp`` without a redirect.

    Starlette's ``Mount`` only matches ``/mcp/``, so a request to the bare
    ``/mcp`` would receive a ``307`` that MCP clients do not follow. An ASGI
    middleware (rather than an HTTP one) keeps streamed responses intact.
    """

    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send):
        if scope["type"] == "http" and scope.get("path") == MCP_MOUNT_PATH:
            scope = dict(scope)
            scope["path"] = MCP_MOUNT_PATH + "/"
            scope["raw_path"] = scope["path"].encode()

        await self.app(scope, receive, send)
