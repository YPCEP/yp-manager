import logging
import os
from pathlib import Path

from app.db.repositories.prompt import PromptQueryModel, PromptRepository

logger = logging.getLogger(__name__)


async def get_prompt(names: str | list[str]) -> str:
    """
    Get a prompt by name. This can be a list for multiple prompts.
    If the prompt is not in the database, it is read from a file.
    """

    if isinstance(names, str):
        names = [names]

    repo = PromptRepository()
    prompt_models = await repo.list(PromptQueryModel(names=names))
    prompts = {p.name: p.content for p in prompt_models}

    outputs = []
    for prompt_name in names:
        if prompt_name in prompts:
            outputs.append(prompts[prompt_name])
            continue

        # If the prompt was not in the database, load from disk.
        prompts_path = os.path.join(
            Path(os.path.abspath(__file__)).parent.parent.parent, "res", "prompts"
        )

        # Text file.
        prompt_path = os.path.join(prompts_path, prompt_name + ".txt")
        if not os.path.exists(prompt_path):
            # Markdown file.
            prompt_path = os.path.join(prompts_path, prompt_name + ".md")
            if not os.path.exists(prompt_path):
                raise ValueError(
                    f"Prompt '{prompt_name}' not found in database or file."
                )

        logger.debug(f"Reading {prompt_name} from disk.")
        with open(prompt_path, "r") as f:
            contents = f.read()
            outputs.append(contents)

    return "\n\n".join(outputs)
