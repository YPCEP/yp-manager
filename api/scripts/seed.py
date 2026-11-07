from pathlib import Path

from app.db.models.base import Base
from app.shared.db import full_url_sync
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

engine = create_engine(full_url_sync)
script_dir = Path(__file__).resolve().parent


def seed():
    print("Seeding database...")

    with Session(engine) as session:
        session.execute(
            text(
                "create extension if not exists vector; create extension if not exists pg_trgm;"
            )
        )
        session.commit()

        Base.metadata.create_all(engine)

        print("Populating tables...")
        with open(script_dir / "seed_populate.sql", "r") as f:
            session.execute(text(f.read()))
        session.commit()

    print("Seeding complete.")


if __name__ == "__main__":
    seed()
