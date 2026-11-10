from datetime import datetime
from typing import Any

from app.db.models.chat import Chat
from app.db.repositories.base import DataModel, GenericRepository, QueryModel
from app.exceptions import NotFoundError
from pydantic import BaseModel
from sqlalchemy import select


class ChatModel(DataModel):
    user_id: str
    type: str
    messages: list | dict | Any
    created_date: datetime


class ChatQueryModel(QueryModel):
    type: str
    search_term: str | None = None


class ChatCreateModel(BaseModel):
    type: str


class ChatUpdateModel(BaseModel):
    id: str
    messages: Any


class ChatRepository(GenericRepository[ChatModel, ChatQueryModel, Chat]):
    async def list(self, query: ChatQueryModel) -> list[ChatModel]:
        user_id = await self.utils.subject_id

        stmt = (
            select(Chat).where(Chat.user_id == user_id).where(Chat.type == query.type)
        )
        if query.search_term:
            from sqlalchemy import String

            stmt = stmt.where(
                Chat.messages.cast(String).ilike(f"%{query.search_term}%")
            )

        stmt = stmt.order_by(Chat.created_date.desc())
        async with self.session() as session:
            chats = await session.scalars(stmt)
            return [ChatModel.model_validate(chat) for chat in chats]

    async def read(self, id: str) -> ChatModel | None:
        user_id = await self.utils.subject_id

        stmt = select(Chat).where(Chat.user_id == user_id).where(Chat.id == id)
        async with self.session() as session:
            chat = await session.scalar(stmt)
            if chat:
                return ChatModel.model_validate(chat)
            return None

    async def create(self, data: ChatCreateModel) -> str:
        user_id = await self.utils.subject_id

        chat = Chat(user_id=user_id, type=data.type)
        async with self.session() as session:
            session.add(chat)
            await session.commit()
            return chat.id

    async def update(self, data: ChatUpdateModel) -> bool:
        # Scope the update to the caller's own chats, so a leaked or guessed
        # chat ID cannot be used to overwrite another user's history.
        user_id = await self.utils.subject_id

        async with self.session() as session:
            stmt = select(Chat).where(Chat.id == data.id).where(Chat.user_id == user_id)
            chat = await session.scalar(stmt)
            if not chat:
                raise NotFoundError("Chat not found")

            chat.messages = data.messages
            await session.commit()
            return True
