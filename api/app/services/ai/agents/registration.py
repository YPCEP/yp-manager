from app.services.ai.prompts import get_prompt
from app.shared.ai import get_ai_core
from pydantic import BaseModel
from pydantic_ai import Agent


class ConciseSummary(BaseModel):
    status: str
    role: str
    industry: str
    contacted_by: str | None
    summary: str


class MatcherSummary(BaseModel):
    summary: str
    score: int


async def registration_summary_agent(concise: bool = False) -> Agent:
    """
    Create agent for summarizing a registration.
    """
    if concise:
        prompt = await get_prompt("registration-summary-concise")
        agent = Agent(
            model=get_ai_core().model, output_type=ConciseSummary, system_prompt=prompt
        )
    else:
        prompt = await get_prompt("registration-summary")
        agent = Agent(model=get_ai_core().model, output_type=str, system_prompt=prompt)
    return agent


async def registration_next_steps_agent() -> Agent:
    """
    Create agent for generating next steps for a registration.
    """
    agent = Agent(
        model=get_ai_core().model,
        output_type=str,
        system_prompt=await get_prompt("registration-next-steps"),
    )
    return agent


async def keyword_extraction_agent() -> Agent:
    """
    Create agent for extracting search keywords from a profile.
    """
    return Agent(
        model=get_ai_core().model,
        output_type=list[str],
        system_prompt=await get_prompt("keyword-extraction"),
    )
