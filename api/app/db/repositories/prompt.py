from app.db.models.prompt import Prompt
from app.db.repositories.base import (
    DataModel,
    GenericRepository,
    QueryModel,
    no_audit,
)
from sqlalchemy import select


class PromptModel(DataModel):
    name: str
    content: str


class PromptQueryModel(QueryModel):
    names: list[str]


class PromptRepository(GenericRepository[PromptModel, PromptQueryModel, Prompt]):
    @no_audit
    async def list(self, query: PromptQueryModel) -> list[PromptModel]:
        stmt = select(Prompt.name, Prompt.content).where(Prompt.name.in_(query.names))
        async with self.session() as session:
            results = (await session.execute(stmt)).fetchall()
            return [
                PromptModel(name=name, content=content) for name, content in results
            ]
