from app.mcp.oauth import (
    MCP_SCOPES,
    DatabaseOAuthProvider,
    mcp_issuer_url,
    mcp_resource_url,
)
from app.mcp.tools import register_tools
from app.services.ai.prompts import get_prompt
from mcp.server.auth.settings import (
    AuthSettings,
    ClientRegistrationOptions,
    RevocationOptions,
)
from mcp.server.mcpserver import MCPServer
from mcp.server.transport_security import TransportSecuritySettings
from starlette.types import ASGIApp, Receive, Scope, Send

# Path the MCP app is mounted at on the API application.
MCP_MOUNT_PATH = "/mcp"

INSTRUCTION_PROMPTS = [
    "program-description",
    "mcp",
]


async def load_instructions() -> str:
    """Load the assistant instructions for the MCP server."""
    return await get_prompt(INSTRUCTION_PROMPTS)


def set_instructions(server: MCPServer, instructions: str) -> None:
    """
    Set the MCP server's instructions after construction.

    ``MCPServer`` exposes ``instructions`` read-only, so the low-level
    attribute is the only writable path in the SDK.
    """
    server._lowlevel_server.instructions = instructions


def create_mcp_server() -> MCPServer:
    """Create the MCP server with its tools and authentication configured."""

    server = MCPServer(
        name="yp-manager",
        title="YP Manager Assistant",
        # The instructions are set from the application lifespan, on the
        # running event loop. Loading them here would query the database on a
        # throwaway loop and leak a connection this loop cannot use.
        instructions=None,
        version="1.0.0",
        # Leave logging configuration to the application.
        log_level=None,
        auth=AuthSettings(
            issuer_url=mcp_issuer_url(),
            resource_server_url=mcp_resource_url(),
            validate_token_resource=True,
            required_scopes=MCP_SCOPES,
            scopes_supported=MCP_SCOPES,
            # MCP clients register themselves (RFC 7591) and can revoke
            # their tokens (RFC 7009).
            client_registration_options=ClientRegistrationOptions(
                enabled=True,
                valid_scopes=MCP_SCOPES,
                default_scopes=MCP_SCOPES,
            ),
            revocation_options=RevocationOptions(enabled=True),
        ),
        auth_server_provider=DatabaseOAuthProvider(),
    )
    register_tools(server)
    return server


mcp_server = create_mcp_server()

# The server runs statelessly so that any worker process can serve any
# request, which matters behind nginx and multiple uvicorn workers.
# DNS rebinding protection is disabled because nginx already enforces the
# Host header and clients authenticate with an OAuth bearer token, not an
# ambient cookie.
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
