"""Discovery documents for the MCP OAuth authorization server.

The SDK serves metadata from inside the mounted MCP app, but OAuth discovery
requires these documents at the origin root: the protected resource metadata
that the ``401`` challenge advertises, and the RFC 8414 path-inserted
authorization server metadata. These routes are added to the main app and
reach the API through the same reverse proxy as ``/api``.
"""

from urllib.parse import urlparse

from app.mcp.oauth import MCP_SCOPES, mcp_issuer_url, mcp_resource_url
from mcp.server.auth.handlers.metadata import MetadataHandler
from mcp.server.auth.routes import (
    build_metadata,
    cors_middleware,
    create_protected_resource_routes,
)
from mcp.server.auth.settings import ClientRegistrationOptions, RevocationOptions
from starlette.routing import Route


def build_discovery_routes() -> list[Route]:
    """Build the well-known metadata routes for the MCP server."""
    issuer_url = mcp_issuer_url()
    resource_url = mcp_resource_url()

    client_registration_options = ClientRegistrationOptions(
        enabled=True,
        valid_scopes=MCP_SCOPES,
        default_scopes=MCP_SCOPES,
    )
    revocation_options = RevocationOptions(enabled=True)

    routes = create_protected_resource_routes(
        resource_url=resource_url,
        authorization_servers=[issuer_url],
        scopes_supported=MCP_SCOPES,
        resource_name="YP Manager Assistant",
    )

    metadata = build_metadata(
        issuer_url=issuer_url,
        service_documentation_url=None,
        client_registration_options=client_registration_options,
        revocation_options=revocation_options,
    )

    # RFC 8414 inserts the well-known segment before the issuer path, so an
    # issuer at ``/api/mcp`` is discovered at ``/.well-known/.../api/mcp``.
    issuer_path = urlparse(issuer_url).path
    routes.append(
        Route(
            f"/.well-known/oauth-authorization-server{issuer_path}",
            endpoint=cors_middleware(
                MetadataHandler(metadata).handle, ["GET", "OPTIONS"]
            ),
            methods=["GET", "OPTIONS"],
        )
    )

    return routes
