import os
from pathlib import Path

from app.db.models import Prompt
from app.shared.db import full_url_sync
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

engine = create_engine(full_url_sync)


def seed():
    print("Seeding prompts...")

    prompt_paths = os.path.join(
        Path(os.path.abspath(__file__)).parent.parent, "app/res/prompts"
    )
    with Session(engine) as session:
        for path in os.listdir(prompt_paths):
            prompt_path = os.path.join(prompt_paths, path)
            with open(prompt_path) as f:
                content = f.read()

            prompt_name = path.removesuffix(".txt")

            # Check if prompt exists
            existing_prompt = session.query(Prompt).filter_by(name=prompt_name).first()
            if existing_prompt:
                existing_prompt.content = content
            else:
                prompt = Prompt(name=prompt_name, content=content)
                session.add(prompt)

        session.commit()

    print("Seeding complete.")


if __name__ == "__main__":
    seed()
