"""Authenticated Model Context Protocol (MCP) server for the assistant tools.

The server exposes the same tools the in-app assistant uses, so external
MCP clients (for example, an IDE or desktop assistant) can act on behalf
of a signed-in user.
"""

from app.mcp.server import (
    INSTRUCTION_PROMPTS,
    MCP_MOUNT_PATH,
    MCPPathMiddleware,
    load_instructions,
    mcp_app,
    mcp_server,
    set_instructions,
)

__all__ = [
    "INSTRUCTION_PROMPTS",
    "MCP_MOUNT_PATH",
    "MCPPathMiddleware",
    "load_instructions",
    "mcp_app",
    "mcp_server",
    "set_instructions",
]
