import logging

from app.db.repositories.connection import ConnectionRepository
from app.db.repositories.registration import RegistrationRepository
from app.exceptions import NotFoundError
from app.services.ai import tools
from app.services.ai.agents.tool_errors import tool_error_hooks
from app.services.ai.prompts import get_prompt
from app.shared.ai import get_ai_core
from pydantic import BaseModel, Field
from pydantic_ai import Agent

logger = logging.getLogger(__name__)

# Public fields we can show without leaking PII.
REGISTRATION_FIELD_WHITELIST = [
    "College Or Vocational School",
    "Country",
    "Degree",
    "Gender",
    "Industry",
    "Industry Work",
    "Languages Read",
    "Languages Spoken",
    "Languages Written",
    "Years Employed In Field",
    "Short Essay",
    "Work Situation",
]


class ConnectOutput(BaseModel):
    response: str = Field(
        description="Your response to the user. This is all they will see."
    )
    candidate_ids: list[str] = Field(
        description="The registration IDs of potential connection candidates."
    )


async def _get_anon_registrations(ctx, registration_ids: list[str]) -> list[dict]:
    """
    Get specific registrations by their registration IDs, and strip PII.
    """

    clean_registrations = []
    repo = RegistrationRepository(ctx.deps.token)

    for id_ in registration_ids:
        try:
            clean_data = await repo.read_public(id_)
            clean_registrations.append(clean_data)
        except NotFoundError:
            continue

    return clean_registrations


async def _candidate_search(ctx, candidate_role: str, keywords: str) -> list[dict]:
    """
    Search for candidates of a specific role.
    Keywords should be a series of single-word terms.
    """

    target_id = ctx.deps.registration_id

    logger.debug(f"Connector searching for {candidate_role} with query '{keywords}'")

    repo = RegistrationRepository(ctx.deps.token)
    candidate_ids = await repo.search_candidates(target_id, candidate_role, keywords)

    if not candidate_ids:
        logger.debug("No connector candidates found.")
        return []

    registrations_clean = await _get_anon_registrations(ctx, candidate_ids)

    return registrations_clean


async def _create_connection_request(
    ctx, candidate_registration_id: str, summary: str
) -> str:
    """
    Creates a connection request to a candidate registration.
    Use this when the user says they like a candidate and want to connect or track them.
    The initial status will be 'watching'.
    The provide the registration id, not their name.
    The summary should briefly explain why this candidate was matched or recommended.
    """

    repo = ConnectionRepository(ctx.deps.token)
    return await repo.watch(candidate_registration_id, summary)


async def connect_agent() -> Agent:
    """
    Create agent for making connections to other users.
    """
    agent = Agent(
        model=get_ai_core().model,
        output_type=str,
        capabilities=[tool_error_hooks()],
        system_prompt=await get_prompt(["program-description", "connect-main"]),
    )
    agent.tool(_candidate_search)
    agent.tool(_create_connection_request)
    agent.tool(tools.get_user_data)

    return agent
