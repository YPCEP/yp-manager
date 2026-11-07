from app.services.ai.prompts import get_prompt
from app.shared.ai import get_ai_core
from pydantic import BaseModel
from pydantic_ai import Agent


class HintOutput(BaseModel):
    title: str
    description: str


async def hint_registration_agent() -> Agent:
    agent = Agent(
        model=get_ai_core().model,
        instructions=await get_prompt(["program-description", "hint-registration"]),
        output_type=list[HintOutput],
    )
    return agent
