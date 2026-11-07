from pathlib import Path

from app.shared.db import full_url_sync
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

engine = create_engine(full_url_sync)
script_dir = Path(__file__).resolve().parent


def seed():
    print("Seeding test database...")

    with Session(engine) as session:
        print("Populating test tables...")
        with open(script_dir / "seed_populate_test.sql", "r") as f:
            session.execute(text(f.read()))

        session.commit()

    print("Seeding complete.")


if __name__ == "__main__":
    seed()
