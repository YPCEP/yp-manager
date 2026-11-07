import asyncio
import json
import os

from app.db.models.kbcontent import KBContent
from app.shared.ai import AICore
from app.shared.db import DBCore
from sqlalchemy import select


async def embed_homepage(replace: bool = False):
    print("Gathering scraped files...")

    async with DBCore.session() as session:
        for file in os.listdir("./data/scraped"):
            contents = json.load(open("./data/scraped/" + file, "r"))

            for title, description in contents.items():
                print(f"Embedding {title}...")
                # Delete any existing.
                stmt = select(KBContent).where(KBContent.title == title)
                existing = await session.scalar(stmt)
                if existing:
                    if not replace:
                        continue
                    print(f"Existed, replacing...")
                    await session.delete(existing)
                    await session.commit()

                embedding = await AICore().create_embedding(description)

                kb_content = KBContent(
                    title=title,
                    description=description,
                    embedding=embedding,
                )
                session.add(kb_content)
                await session.commit()

    print("Done.")


if __name__ == "__main__":
    asyncio.run(embed_homepage())
