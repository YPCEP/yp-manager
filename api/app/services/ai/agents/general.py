from app.services.ai.agents.matcher import (
    display_matches,
    field_fuzzy_search,
    keyword_search,
)
from app.services.ai.agents.tool_errors import tool_error_hooks
from app.services.ai.prompts import get_prompt
from app.services.ai.tools import (
    get_registration,
    get_registration_files,
    get_task,
    get_user_data,
    list_groups,
    list_registrations,
    list_tasks,
    search_files,
    search_user_guide,
)
from app.shared.ai import get_ai_core
from pydantic_ai import Agent


async def general_agent() -> Agent:
    agent = Agent(
        model=get_ai_core().model,
        capabilities=[tool_error_hooks()],
        system_prompt=await get_prompt(
            [
                "program-description",
                "ai-main",
                "general-main",
                "knowledge",
                "matcher-main",
                "task-main",
            ]
        ),
    )

    agent.tool(keyword_search)
    agent.tool(field_fuzzy_search)
    agent.tool_plain(display_matches)

    agent.tool(list_groups)
    agent.tool(list_registrations)
    agent.tool(get_registration)
    agent.tool(get_registration_files)
    agent.tool(search_files)
    agent.tool(get_user_data)
    agent.tool_plain(search_user_guide)
    agent.tool(list_tasks)
    agent.tool(get_task)

    return agent
