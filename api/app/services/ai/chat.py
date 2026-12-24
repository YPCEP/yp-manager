import json
import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Any, Awaitable, Callable, Literal

from app.db.data_utils import DataUtils
from app.db.repositories.chat import (
    ChatCreateModel,
    ChatQueryModel,
    ChatRepository,
    ChatUpdateModel,
)
from app.db.repositories.user import UserRepository
from app.exceptions import BadRequestError, ForbiddenError, NotFoundError
from app.services.ai.agents.base import ChatDependencies
from app.services.ai.agents.connect import connect_agent
from app.services.ai.agents.general import general_agent
from app.services.ai.ai import AIService
from app.services.ai.tools import PUBLIC_TOOLS
from app.shared.analytics import set_trace_id
from pydantic import BaseModel
from pydantic_ai import (
    Agent,
    CallToolsNode,
    ModelMessagesTypeAdapter,
    ModelResponse,
    ModelResponsePart,
    TextContent,
    TextPart,
    ToolCallPart,
    ToolReturnPart,
    UserPromptPart,
)
from starlette.responses import StreamingResponse


@dataclass(frozen=True)
class ChatTypeConfig:
    """Per-chat-type configuration: required feature and agent factory."""

    feature: str
    agent_factory: Callable[[], Awaitable[Agent]]


CHAT_CONFIGS = {
    "general": ChatTypeConfig(feature="assistant", agent_factory=general_agent),
    "connect": ChatTypeConfig(feature="connect", agent_factory=connect_agent),
}
CHAT_TYPES = list(CHAT_CONFIGS.keys())


class ChatContext(BaseModel):
    type: str
    key: str
    value: Any
    label: str


class ChatMessage(BaseModel):
    id: str
    role: str
    content: str
    context: list[ChatContext] | None = None
    tool_events: list[dict] | None = None


class ChatSummary(BaseModel):
    id: str
    name: str
    date: datetime


class AIChatService(AIService):
    """
    Service for AI chats.
    """

    def __init__(
        self, token: str | None = None, chat_type: Literal[*CHAT_TYPES] = "knowledge"
    ):
        super().__init__(token)

        if chat_type not in CHAT_CONFIGS:
            raise BadRequestError("Unsupported chat type")

        self.chat_type = chat_type

    async def _get_agent(self):
        config = CHAT_CONFIGS.get(self.chat_type, CHAT_CONFIGS["general"])
        return await config.agent_factory()

    async def _check_feature_access(self):
        config = CHAT_CONFIGS.get(self.chat_type, CHAT_CONFIGS["general"])
        feature = config.feature

        if not await DataUtils(self.token).check_feature(feature):
            raise ForbiddenError("Unauthorized")

    async def list_chats(self, search_term: str | None = None) -> list[ChatSummary]:
        """
        List the user's chats. Returns a list of (id, name, date) tuples.
        """

        repo = ChatRepository(self.token)
        chats = await repo.list(
            ChatQueryModel(type=self.chat_type, search_term=search_term)
        )

        results = []

        for chat in chats:
            # Get first non-system message
            preview_content = ""
            for model_message in ModelMessagesTypeAdapter.validate_json(
                json.dumps(chat.messages)
            ):
                for part in model_message.parts:
                    if type(part) not in [
                        TextPart,
                        UserPromptPart,
                        ModelResponsePart,
                    ]:
                        continue

                    if hasattr(part, "content"):
                        if isinstance(part.content, str):
                            preview_content += part.content
                        elif isinstance(part.content, list):
                            for item in part.content:
                                if hasattr(item, "content") and isinstance(
                                    item.content, str
                                ):
                                    preview_content += item.content
                        elif hasattr(part.content, "content") and isinstance(
                            part.content.content, str
                        ):
                            preview_content += part.content.content

                if preview_content != "":
                    break

            results.append(
                ChatSummary(id=chat.id, name=preview_content, date=chat.created_date)
            )

        return results

    async def get_chat(self, chat_id) -> list[ChatMessage]:
        """
        List a certain chat. Returns a list of ChatMessage models.
        """

        repo = ChatRepository(self.token)
        chat = await repo.read(chat_id)
        if not chat:
            raise NotFoundError("Chat not found")

        # Convert to frontend-expected format
        history = []
        for model_message in ModelMessagesTypeAdapter.validate_json(
            json.dumps(chat.messages)
        ):
            is_assistant = isinstance(model_message, ModelResponse)
            content = ""
            context = None
            tool_events = []

            for part in model_message.parts:
                if isinstance(part, ToolCallPart):
                    tool_name = getattr(part, "tool_name", "")
                    if tool_name in PUBLIC_TOOLS:
                        args = (
                            part.args_as_dict()
                            if hasattr(part, "args_as_dict")
                            else getattr(part, "args", None)
                        )
                        tool_events.append(
                            {"event": "tool_call", "tool_name": tool_name, "args": args}
                        )
                    continue

                if isinstance(part, ToolReturnPart):
                    tool_name = getattr(part, "tool_name", "")
                    if tool_name in PUBLIC_TOOLS:
                        raw_content = getattr(part, "content", None)
                        if hasattr(raw_content, "model_dump"):
                            part_content = raw_content.model_dump()
                        elif isinstance(raw_content, list):
                            part_content = [
                                (
                                    item.model_dump()
                                    if hasattr(item, "model_dump")
                                    else item
                                )
                                for item in raw_content
                            ]
                        else:
                            part_content = raw_content
                        tool_events.append(
                            {
                                "event": "tool_return",
                                "tool_name": tool_name,
                                "content": part_content,
                            }
                        )
                    continue

                if type(part) not in [TextPart, UserPromptPart, ModelResponsePart]:
                    continue

                # Parse content and metadata, depending on the part type.
                if hasattr(part, "content"):
                    if isinstance(part.content, str):
                        content += part.content
                    elif isinstance(part.content, list):
                        for item in part.content:
                            if hasattr(item, "content") and isinstance(
                                item.content, str
                            ):
                                content += item.content
                            if hasattr(item, "metadata") and isinstance(
                                getattr(item, "metadata", None), dict
                            ):
                                if "context" in item.metadata:
                                    context = item.metadata["context"]
                    elif hasattr(part.content, "content"):
                        if isinstance(part.content.content, str):
                            content += part.content.content
                        if hasattr(part.content, "metadata") and isinstance(
                            getattr(part.content, "metadata", None), dict
                        ):
                            if "context" in part.content.metadata:
                                context = part.content.metadata["context"]

            if content == "" and len(tool_events) == 0:
                continue

            # If a message only has tool returns (ModelRequest), it acts as a user message in pydantic-ai,
            # but for the UI to render the tools, we want it grouped with the 'model' role.
            role = "model" if is_assistant or len(tool_events) > 0 else "user"
            history.append(
                ChatMessage(
                    id=f"msg_{len(history)}",
                    role=role,
                    content=content,
                    context=context,
                    tool_events=tool_events if len(tool_events) > 0 else None,
                )
            )

        return history

    async def chat(
        self,
        chat_id: str | None,
        message: str,
        context: list[ChatContext] | None = None,
    ) -> StreamingResponse:
        """
        Send a chat message to the AI
        :param chat_id: ID of the chat in the database. If None, a new chat is created.
        :param message: User message to send to the AI
        :param context: Additional context data.
        """

        repo = ChatRepository(self.token)
        user_repo = UserRepository(self.token)

        # Raises UnauthorizedError when no valid token is supplied.
        user_id = await DataUtils(self.token).subject_id

        # Check feature access
        await self._check_feature_access()

        # A new chat row is only written once the first model response succeeds, so a
        # failed inference never leaves behind an empty, nameless chat. The ID is
        # generated up front so the client can address the chat while it streams.
        is_new_chat = chat_id is None
        if chat_id:
            chat = await repo.read(chat_id)
            if not chat:
                raise NotFoundError("Chat not found")
        else:
            chat_id = str(uuid.uuid4())
            chat = None

        # Set up dependencies.
        own_user = await user_repo.read(user_id)
        if not own_user:
            raise NotFoundError("User not found")

        registration_id = own_user.registration_id

        # Append data to message if present.
        if context:
            user_prompt = [TextContent(content=message, metadata={"context": context})]
        else:
            user_prompt = message

        # Format chat history.
        history = (
            ModelMessagesTypeAdapter.validate_json(json.dumps(chat.messages))
            if chat
            else []
        )

        await set_trace_id(chat_id)
        agent = await self._get_agent()
        deps = ChatDependencies(
            token=self.token,
            user_id=user_id,
            registration_id=registration_id,
            context=context,
        )

        async def stream_messages():
            yield json.dumps({"id": chat_id}) + "\n"

            async with agent.iter(
                user_prompt, message_history=history, deps=deps
            ) as run:
                async for node in run:
                    # Tool call parameters.
                    if isinstance(node, CallToolsNode):
                        if hasattr(node, "model_response"):
                            for part in getattr(node.model_response, "parts", []):
                                if isinstance(part, ToolCallPart):
                                    tool_name = getattr(part, "tool_name", "")
                                    if tool_name in PUBLIC_TOOLS:
                                        args = (
                                            part.args_as_dict()
                                            if hasattr(part, "args_as_dict")
                                            else getattr(part, "args", None)
                                        )
                                        yield json.dumps(
                                            {
                                                "event": "tool_call",
                                                "tool_name": tool_name,
                                                "args": args,
                                            }
                                        ) + "\n"

                    # Tool call return.
                    elif agent.is_model_request_node(node):
                        if hasattr(node, "request"):
                            for part in getattr(node.request, "parts", []):
                                if isinstance(part, ToolReturnPart):
                                    tool_name = getattr(part, "tool_name", "")
                                    if tool_name in PUBLIC_TOOLS:
                                        raw_content = getattr(part, "content", None)
                                        if hasattr(raw_content, "model_dump"):
                                            content = raw_content.model_dump()
                                        elif isinstance(raw_content, list):
                                            content = [
                                                (
                                                    item.model_dump()
                                                    if hasattr(item, "model_dump")
                                                    else item
                                                )
                                                for item in raw_content
                                            ]
                                        else:
                                            content = raw_content

                                        yield json.dumps(
                                            {
                                                "event": "tool_return",
                                                "tool_name": tool_name,
                                                "content": content,
                                            }
                                        ) + "\n"

                        async with node.stream(run.ctx) as stream:
                            async for text in stream.stream_text(delta=True):
                                yield json.dumps({"text": text}) + "\n"

            # Commit DB once the run has completed. A new chat is inserted here, after
            # inference succeeds, so a failed first call never creates a row.
            all_messages = json.loads(run.all_messages_json().decode())
            if is_new_chat:
                await repo.create(
                    ChatCreateModel(
                        id=chat_id, type=self.chat_type, messages=all_messages
                    )
                )
            else:
                await repo.update(ChatUpdateModel(id=chat_id, messages=all_messages))

        return StreamingResponse(stream_messages(), media_type="application/x-ndjson")
