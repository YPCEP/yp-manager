from typing import Any

from app.db.models import KBContent
from app.db.repositories.base import (
    DataModel,
    GenericRepository,
    QueryModel,
    no_audit,
)
from pydantic import Field
from sqlalchemy import select


class KBContentModel(DataModel):
    title: str
    description: str
    embedding: Any = Field(exclude=True, default=None)


class KBContentQueryModel(QueryModel):
    embedding: list[float]


class KnowledgeBaseRepository(
    GenericRepository[KBContentModel, KBContentQueryModel, KBContent]
):
    @no_audit
    async def list(self, query: KBContentQueryModel) -> list[dict[str, str]]:
        stmt = (
            select(KBContent)
            .order_by(KBContent.embedding.cosine_distance(query.embedding))
            .limit(query.limit)
        )
        async with self.session() as session:
            results = (await session.scalars(stmt)).all()

            output = []
            for result in results:
                output.append(
                    {
                        "title": result.title,
                        "description": result.description,
                    }
                )

            return output
