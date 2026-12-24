from datetime import datetime
from typing import Any, List

from app.db.models.chat import Chat
from app.db.models.user import User
from app.db.repositories.base import DataModel, GenericRepository, QueryModel
from app.exceptions import NotFoundError
from pydantic import BaseModel
from sqlalchemy import String, select


class ChatModel(DataModel):
    user_id: str
    type: str
    messages: list | dict | Any
    created_date: datetime


class ChatQueryModel(QueryModel):
    type: str
    search_term: str | None = None


class ChatAdminQueryModel(QueryModel):
    """Filters for the cross-user admin chat listing."""

    user_id: str | None = None
    type: str | None = None
    search_term: str | None = None


class ChatAdminModel(DataModel):
    """A chat row plus the owning user, for the admin views."""

    user_id: str
    type: str
    created_date: datetime
    messages: list | dict | Any
    user_first_name: str | None = None
    user_last_name: str | None = None
    user_email: str | None = None
    registration_id: str | None = None


class ChatCreateModel(BaseModel):
    type: str
    id: str | None = None
    messages: Any = None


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
            stmt = stmt.where(
                Chat.messages.cast(String).ilike(f"%{query.search_term}%")
            )

        stmt = stmt.order_by(Chat.created_date.desc())
        async with self.session() as session:
            chats = await session.scalars(stmt)
            models = [ChatModel.model_validate(chat) for chat in chats]
            await self.audit_log([model.id for model in models], "chat", "read")
            return models

    async def list_all(self, query: ChatAdminQueryModel) -> List[ChatAdminModel]:
        """List every chat in the system, across all users."""

        # Cross-user reads are strictly limited to admins with the `chatadmin` feature.
        # feature is enforced here rather than only at the call site. A caller
        # that forgets the check still cannot read another user's chats.
        await self.utils.check_feature("adminpanel")
        await self.utils.check_feature("chat_admin")

        stmt = (
            select(Chat, User)
            .join(User, User.id == Chat.user_id)
            .order_by(Chat.created_date.desc(), Chat.id)
        )

        if query.user_id:
            stmt = stmt.where(Chat.user_id == query.user_id)
        if query.type:
            stmt = stmt.where(Chat.type == query.type)
        if query.search_term:
            stmt = stmt.where(
                Chat.messages.cast(String).ilike(f"%{query.search_term}%")
            )

        stmt = stmt.offset(query.start)
        if query.limit > 0:
            stmt = stmt.limit(query.limit)

        async with self.session() as session:
            rows = (await session.execute(stmt)).all()
            models = [
                ChatAdminModel(
                    id=chat.id,
                    user_id=chat.user_id,
                    type=chat.type,
                    created_date=chat.created_date,
                    messages=chat.messages,
                    user_first_name=user.first_name,
                    user_last_name=user.last_name,
                    user_email=user.email,
                    registration_id=user.registration_id,
                )
                for chat, user in rows
            ]

            await self.audit_log([model.id for model in models], "chat", "read")
            return models

    async def read_admin(self, id: str) -> ChatAdminModel | None:
        """
        Read any chat by ID, ignoring ownership.
        Like list_all, this is restricted to the admin panel.
        """

        await self.utils.check_feature("adminpanel")

        stmt = (
            select(Chat, User).join(User, User.id == Chat.user_id).where(Chat.id == id)
        )

        async with self.session() as session:
            row = (await session.execute(stmt)).first()
            if not row:
                return None

            chat, user = row
            model = ChatAdminModel(
                id=chat.id,
                user_id=chat.user_id,
                type=chat.type,
                created_date=chat.created_date,
                messages=chat.messages,
                user_first_name=user.first_name,
                user_last_name=user.last_name,
                user_email=user.email,
                registration_id=user.registration_id,
            )
            await self.audit_log(model.id, "chat", "read")
            return model

    async def read(self, id: str) -> ChatModel | None:
        user_id = await self.utils.subject_id

        stmt = select(Chat).where(Chat.user_id == user_id).where(Chat.id == id)
        async with self.session() as session:
            chat = await session.scalar(stmt)
            if chat:
                await self.audit_log(id, "chat", "read")
                return ChatModel.model_validate(chat)
            return None

    async def create(self, data: ChatCreateModel) -> str:
        user_id = await self.utils.subject_id

        chat = Chat(
            user_id=user_id,
            type=data.type,
            messages=data.messages if data.messages is not None else [],
        )

        # Allow the caller to supply the ID so a chat can be addressed before it is written.
        if data.id:
            chat.id = data.id

        async with self.session() as session:
            session.add(chat)
            await session.commit()
            await session.refresh(chat)

            await self.audit_log(
                chat.id, "chat", "create", None, ChatModel.model_validate(chat)
            )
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

            before = ChatModel.model_validate(chat)

            chat.messages = data.messages
            await session.commit()

            await self.audit_log(
                chat.id,
                "chat",
                "update",
                before,
                ChatModel.model_validate(chat),
            )
            return True
