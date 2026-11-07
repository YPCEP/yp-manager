from app.services.ai.prompts import get_prompt
from app.shared.ai import get_ai_core
from pydantic import BaseModel, Field
from pydantic_ai import Agent


class CreatedTask(BaseModel):
    title: str
    description: str


class TaskOutput(BaseModel):
    created_tasks: list[CreatedTask] = Field(
        description="List of new tasks described in the resource"
    )
    updated_tasks: list[str] = Field(
        description="List of updated tasks described in the resource"
    )


async def task_inference_agent() -> Agent:
    agent = Agent(
        model=get_ai_core().model,
        instructions=await get_prompt(["program-description", "task-inference"]),
        output_type=TaskOutput,
    )
    return agent


async def task_completion_checker_agent() -> Agent:
    agent = Agent(
        model=get_ai_core().model,
        instructions=await get_prompt(["program-description", "task-completion"]),
        output_type=list[str],
    )
    return agent
