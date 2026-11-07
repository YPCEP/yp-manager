import asyncio
from pathlib import Path

from app.db.models.kbcontent import KBContent
from app.shared.ai import AICore
from app.shared.db import DBCore

# Docs paths.

current_dir = Path(__file__).parent
root_dir = current_dir.parent.parent
docs_dir = root_dir / "docs"
source_dir = docs_dir / "source"


def parse_rst_sections(rst_text: str, filename: str) -> list[dict]:
    lines = rst_text.splitlines()
    sections = []

    current_title = "Overview"
    current_content = []

    i = 0
    while i < len(lines):
        line = lines[i]

        # Check if next line is a header underline.
        if i + 1 < len(lines) and len(lines[i + 1].strip()) >= 3:
            underline = lines[i + 1].strip()

            # Common RST underline chars.
            if len(set(underline)) == 1 and underline[0] in "=-`:'\"~^_*+#<>":
                # Typical rule: underline should be at least as long as the text.
                target_len = len(line.strip())

                # Sometimes people use shorter underlines by accident, but we check if it's close or matching.
                if len(underline) >= target_len - 1 and target_len > 0:

                    # Save current section if it has content.
                    content_str = "\n".join(current_content).strip()
                    if content_str:
                        sections.append(
                            {
                                "title": f"{filename} - {current_title}",
                                "description": content_str,
                            }
                        )

                    # Start new section.
                    current_title = line.strip()
                    current_content = []

                    i += 2
                    continue

        current_content.append(line)
        i += 1

    content_str = "\n".join(current_content).strip()
    if content_str:
        sections.append(
            {"title": f"{filename} - {current_title}", "description": content_str}
        )

    return sections


async def embed_docs():
    print("Gathering RST files...")

    rst_files = list(source_dir.rglob("*.rst"))

    from sqlalchemy import delete

    async with DBCore.session() as session:
        print("Clearing existing kbcontent...")
        await session.execute(delete(KBContent))
        await session.commit()

        for rst_file in rst_files:
            rel_path = rst_file.relative_to(source_dir)
            filename = str(rel_path).replace("\\", "/")

            with open(rst_file, "r", encoding="utf-8") as f:
                content = f.read()

            sections = parse_rst_sections(content, filename)

            for section in sections:
                if not section["description"]:
                    continue

                print(f"Embedding {section['title']}...")
                embedding = await AICore().create_embedding(section["description"])

                kb_content = KBContent(
                    title=section["title"],
                    description=section["description"],
                    embedding=embedding,
                )
                session.add(kb_content)

        print("Committing to database...")
        await session.commit()

    print("Done.")


if __name__ == "__main__":
    asyncio.run(embed_docs())
