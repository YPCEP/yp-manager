"""MCP tools backed by the in-app assistant.

The functions in :mod:`app.services.ai.tools` and
:mod:`app.services.ai.agents.matcher` expect a pydantic-ai ``RunContext``
whose ``deps`` hold the caller's session token. These wrappers build a
stand-in context from the bearer token on the MCP request and delegate to
the same implementations, so authorization and behaviour stay identical
between the app and MCP clients.

Tools that only drive the web UI, such as ``display_matches``, are not
exposed because there is no screen to update.
"""

from dataclasses import dataclass

from app.exceptions import UnauthorizedError
from app.services.ai import tools
from app.services.ai.agents import matcher
from app.services.ai.prompts import get_prompt
from mcp.server.mcpserver import Context, MCPServer


@dataclass
class MCPDependencies:
    """Dependencies passed to the reused agent tools."""

    token: str
    match_count: int = 0


@dataclass
class MCPToolContext:
    """Stand-in for a pydantic-ai ``RunContext`` in the agent tools."""

    deps: MCPDependencies


def _context(ctx: Context) -> MCPToolContext:
    """
    Build a tool context from the bearer token on the current request.

    :raises UnauthorizedError: If the request carries no bearer token.
    """
    headers = ctx.headers or {}
    authorization = headers.get("authorization", "")
    if not authorization.lower().startswith("bearer "):
        raise UnauthorizedError("Authentication required")

    return MCPToolContext(deps=MCPDependencies(token=authorization[7:].strip()))


def register_tools(server: MCPServer) -> None:
    """Register the assistant's tools on the MCP server."""

    @server.tool()
    async def get_matcher_instructions():
        """
        Get instructions for matching.
        IMPORTANT: Call this **first** if the user:
        - Asks to 'match' profiles or search for 'matches'.
        - Wants to search for registrations by a certain property (eg. industry, resume contents).
        """
        return await get_prompt("matcher-main")

    @server.tool()
    async def search_user_guide(query: str):
        """Search the user guide semantically, given a query."""
        return await tools.search_user_guide(query)

    @server.tool()
    async def search_files(ctx: Context, query: str, limit: int = 3):
        """
        Search the uploaded registration files semantically, given a query.

        Limited to three results by default, with a maximum of ten.
        """
        return await tools.search_files(_context(ctx), query=query, limit=limit)

    @server.tool()
    async def list_groups(ctx: Context):
        """
        List every group/region you can access, including their leader(s) registrations IDs.

        The returned registrations IDs can be used if their names or data are needed.
        """
        return await tools.list_groups(_context(ctx))

    @server.tool()
    async def list_registrations(
        ctx: Context,
        roles: list[str] | None = None,
        status: str | None = None,
        group: str | None = None,
        search_term: str | None = None,
        only_assigned: bool = False,
        unassigned: bool = False,
        only_with_files: bool = False,
        limit: int = 10,
        start: int = 0,
    ):
        """
        List registrations, optionally filtered by various criteria.
        Limited to 10 results by default, so adjust if you need more.

        ``only_assigned`` limits to registrations assigned to the current
        user, and ``unassigned`` limits to registrations without assignments.
        """
        return await tools.list_registrations(
            _context(ctx),
            roles=roles,
            status=status,
            group=group,
            search_term=search_term,
            only_assigned=only_assigned,
            unassigned=unassigned,
            only_with_files=only_with_files,
            limit=limit,
            start=start,
        )

    @server.tool()
    async def get_registration(ctx: Context, id: str):
        """Get a single registration by ID to view more details."""
        return await tools.get_registration(_context(ctx), id=id)

    @server.tool()
    async def get_registration_files(ctx: Context, id: str):
        """Get the contents of every file uploaded for a registration."""
        return await tools.get_registration_files(_context(ctx), id=id)

    @server.tool()
    async def get_user_data(ctx: Context):
        """
        Get all of the current user's data.

        Call this whenever you need to know about the current user.
        """
        return await tools.get_user_data(_context(ctx))

    @server.tool()
    async def list_tasks(ctx: Context):
        """Get the list of the current user's tasks."""
        return await tools.list_tasks(_context(ctx))

    @server.tool()
    async def get_task(ctx: Context, task_id: str):
        """
        Get one of the current user's tasks by ID.

        Returns nothing if the task does not exist.
        """
        return await tools.get_task(_context(ctx), task_id=task_id)

    @server.tool()
    async def keyword_search(ctx: Context, target_id: str, keywords: list[str]):
        """Find smart matches for a registration using keyword search."""
        return await matcher.keyword_search(
            _context(ctx), target_id=target_id, keywords=keywords
        )

    @server.tool()
    async def field_fuzzy_search(ctx: Context, target_id: str, field: str, value: str):
        """Find candidate matches with a fuzzy match on a registration field."""
        return await matcher.field_fuzzy_search(
            _context(ctx), target_id=target_id, field=field, value=value
        )
