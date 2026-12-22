"""Authenticated Model Context Protocol (MCP) server for the assistant tools.

The server exposes the same tools the in-app assistant uses, so external
MCP clients (for example, an IDE or desktop assistant) can act on behalf
of a signed-in user.
"""

from app.mcp.server import MCP_MOUNT_PATH, MCPPathMiddleware, mcp_app, mcp_server

__all__ = ["MCP_MOUNT_PATH", "MCPPathMiddleware", "mcp_app", "mcp_server"]
