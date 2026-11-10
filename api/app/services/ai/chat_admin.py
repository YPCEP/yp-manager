import dataclasses
import json
from datetime import datetime
from typing import Any, Literal

from app.db.data_utils import DataUtils
from app.db.repositories.chat import (
    ChatAdminModel,
    ChatAdminQueryModel,
    ChatRepository,
)
from app.exceptions import NotFoundError
from app.services.ai.tools import PUBLIC_TOOLS
from pydantic import BaseModel
from pydantic_ai import ModelMessagesTypeAdapter, ModelResponse

# Part kinds that represent a tool call or its result.
# The `builtin-` variants are native provider tools, which are debug-only here.
TOOL_CALL_KINDS = {"tool-call", "builtin-tool-call"}
TOOL_RETURN_KINDS = {"tool-return", "builtin-tool-return"}

# Part kinds for system prompts and persisted instructions. These are kept
# separate from user content so the admin view never mistakes them for a
# message the user wrote.
SYSTEM_PROMPT_KINDS = {"system-prompt", "instruction"}

# How much of the first message to show as a list preview.
PREVIEW_LENGTH = 160


def _serialize(value: Any) -> Any:
    """
    Convert an arbitrary message value into JSON-serializable data.
    Unknown objects fall back to their string form so a single unusual
    tool return cannot break the whole response.
    """

    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    if hasattr(value, "model_dump"):
        return _serialize(value.model_dump())
    if dataclasses.is_dataclass(value) and not isinstance(value, type):
        return _serialize(dataclasses.asdict(value))
    if isinstance(value, dict):
        return {str(key): _serialize(item) for key, item in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [_serialize(item) for item in value]
    return str(value)


def _content_and_context(part) -> tuple[str, Any]:
    """
    Extract the text and any attached context from a text-like part.
    This mirrors the public chat parser so the admin view shows the same content.
    """

    content = ""
    context = None
    value = getattr(part, "content", None)

    if isinstance(value, str):
        content += value
    elif isinstance(value, list):
        for item in value:
            item_content = getattr(item, "content", None)
            if isinstance(item_content, str):
                content += item_content
            metadata = getattr(item, "metadata", None)
            if isinstance(metadata, dict) and "context" in metadata:
                context = metadata["context"]
    elif value is not None and hasattr(value, "content"):
        if isinstance(value.content, str):
            content += value.content
        metadata = getattr(value, "metadata", None)
        if isinstance(metadata, dict) and "context" in metadata:
            context = metadata["context"]

    return content, context


class AdminToolEvent(BaseModel):
    """
    A single tool interaction, with the debug fields the public chat hides.
    `is_public` marks tools that are normally streamed to the conversation owner.
    """

    event: Literal["tool_call", "tool_return"]
    tool_name: str
    tool_call_id: str | None = None
    is_public: bool = False
    tool_kind: str | None = None
    args: Any | None = None
    content: Any | None = None
    outcome: str | None = None
    timestamp: datetime | None = None
    retry: Any | None = None


class AdminSystemPrompt(BaseModel):
    """A system prompt or instruction persisted in the message history."""

    kind: str
    content: str
    timestamp: datetime | None = None
    dynamic_ref: str | None = None
    context_id: str | None = None
    scope: str | None = None
    name: str | None = None
    id: str | None = None
    metadata: Any | None = None


class AdminChatMessage(BaseModel):
    """A single model message, including every tool call and return."""

    id: str
    role: str
    kind: str
    content: str
    context: Any | None = None
    system_prompts: list[AdminSystemPrompt] | None = None
    tool_events: list[AdminToolEvent] | None = None
    model_name: str | None = None
    provider_name: str | None = None
    finish_reason: str | None = None
    usage: dict | None = None
    timestamp: datetime | None = None


class AdminChatSummary(BaseModel):
    """A chat row for the admin listing, with a preview of the first content."""

    id: str
    type: str
    created_date: datetime
    user_id: str
    user_name: str
    user_email: str | None = None
    registration_id: str | None = None
    preview: str = ""
    message_count: int = 0
    tool_call_count: int = 0


class AdminChatDetail(AdminChatSummary):
    """A full chat, including every message and tool interaction."""

    messages: list[AdminChatMessage]


class AIChatAdminService(DataUtils):
    """
    Read-only admin view over every user's AI conversations.

    Authorization is enforced with the `adminpanel` feature in the chat
    repository, so these methods never read across users by accident.
    """

    def _user_name(self, chat: ChatAdminModel) -> str:
        """Join the owner's name into a single display string."""

        name = " ".join(
            part for part in [chat.user_first_name, chat.user_last_name] if part
        )
        return name or chat.user_email or chat.user_id

    def _parse_messages(self, messages: Any) -> list[AdminChatMessage]:
        """Turn the stored pydantic-ai history into the admin debug format."""

        parsed = []
        for model_message in ModelMessagesTypeAdapter.validate_json(
            json.dumps(messages)
        ):
            is_response = isinstance(model_message, ModelResponse)
            content = ""
            context = None
            system_prompts: list[AdminSystemPrompt] = []
            tool_events: list[AdminToolEvent] = []

            for part in model_message.parts:
                part_kind = getattr(part, "part_kind", "")

                # System prompts and persisted instructions are their own type,
                # never merged into the user-visible message content.
                if part_kind in SYSTEM_PROMPT_KINDS:
                    instruction_id = getattr(part, "id", None)
                    system_prompts.append(
                        AdminSystemPrompt(
                            kind=part_kind,
                            content=getattr(part, "content", "") or "",
                            timestamp=getattr(part, "timestamp", None),
                            dynamic_ref=getattr(part, "dynamic_ref", None),
                            context_id=getattr(part, "context_id", None),
                            scope=getattr(part, "scope", None),
                            name=getattr(part, "name", None),
                            id=str(instruction_id) if instruction_id else None,
                            metadata=_serialize(getattr(part, "metadata", None)),
                        )
                    )
                    continue

                # Tool calls carry the arguments the model requested.
                if part_kind in TOOL_CALL_KINDS:
                    tool_name = getattr(part, "tool_name", "")
                    args = (
                        part.args_as_dict()
                        if hasattr(part, "args_as_dict")
                        else getattr(part, "args", None)
                    )
                    tool_events.append(
                        AdminToolEvent(
                            event="tool_call",
                            tool_name=tool_name,
                            tool_call_id=getattr(part, "tool_call_id", None),
                            is_public=tool_name in PUBLIC_TOOLS,
                            tool_kind=getattr(part, "tool_kind", None),
                            args=_serialize(args),
                        )
                    )
                    continue

                # Tool returns carry the result and the outcome for debugging.
                if part_kind in TOOL_RETURN_KINDS:
                    tool_name = getattr(part, "tool_name", "")
                    tool_events.append(
                        AdminToolEvent(
                            event="tool_return",
                            tool_name=tool_name,
                            tool_call_id=getattr(part, "tool_call_id", None),
                            is_public=tool_name in PUBLIC_TOOLS,
                            tool_kind=getattr(part, "tool_kind", None),
                            content=_serialize(getattr(part, "content", None)),
                            outcome=getattr(part, "outcome", None),
                            timestamp=getattr(part, "timestamp", None),
                            retry=_serialize(getattr(part, "retry", None)),
                        )
                    )
                    continue

                # Everything else that carries text is message content.
                part_content, part_context = _content_and_context(part)
                content += part_content
                if part_context is not None:
                    context = part_context

            # Responses report the model and usage for this turn.
            model_name = None
            provider_name = None
            finish_reason = None
            usage = None
            if is_response:
                model_name = getattr(model_message, "model_name", None)
                provider_name = getattr(model_message, "provider_name", None)
                finish_reason = getattr(model_message, "finish_reason", None)
                usage = _serialize(getattr(model_message, "usage", None))

            # A message made only of tool returns is a model-driven request,
            # so it is grouped with the model role for display. A request whose
            # only content is a system prompt gets its own system role.
            if is_response or tool_events:
                role = "model"
            elif system_prompts and not content:
                role = "system"
            else:
                role = "user"
            kind = getattr(model_message, "kind", "request")

            parsed.append(
                AdminChatMessage(
                    id=f"msg_{len(parsed)}",
                    role=role,
                    kind=kind,
                    content=content,
                    context=context,
                    system_prompts=system_prompts or None,
                    tool_events=tool_events or None,
                    model_name=model_name,
                    provider_name=provider_name,
                    finish_reason=finish_reason,
                    usage=usage,
                    timestamp=getattr(model_message, "timestamp", None),
                )
            )

        return parsed

    def _summarize(
        self, chat: ChatAdminModel, messages: list[AdminChatMessage]
    ) -> AdminChatSummary:
        """Build the list row for a chat from its parsed messages."""

        preview = ""
        for message in messages:
            if message.content:
                preview = message.content
                break

        tool_call_count = sum(
            1
            for message in messages
            for event in (message.tool_events or [])
            if event.event == "tool_call"
        )

        return AdminChatSummary(
            id=chat.id,
            type=chat.type,
            created_date=chat.created_date,
            user_id=chat.user_id,
            user_name=self._user_name(chat),
            user_email=chat.user_email,
            registration_id=chat.registration_id,
            preview=preview[:PREVIEW_LENGTH],
            message_count=len(messages),
            tool_call_count=tool_call_count,
        )

    async def list_chats(
        self,
        chat_type: str | None = None,
        user_id: str | None = None,
        search_term: str | None = None,
        limit: int = 50,
        start: int = 0,
    ) -> list[AdminChatSummary]:
        """List chats across all users, newest first."""

        repo = ChatRepository(self.token)
        chats = await repo.list_all(
            ChatAdminQueryModel(
                type=chat_type,
                user_id=user_id,
                search_term=search_term,
                limit=limit,
                start=start,
            )
        )

        return [
            self._summarize(chat, self._parse_messages(chat.messages)) for chat in chats
        ]

    async def get_chat(self, chat_id: str) -> AdminChatDetail:
        """Read a single chat with its full message history and tool debug data."""

        repo = ChatRepository(self.token)
        chat = await repo.read_admin(chat_id)
        if not chat:
            raise NotFoundError("Chat not found")

        messages = self._parse_messages(chat.messages)
        summary = self._summarize(chat, messages)

        return AdminChatDetail(**summary.model_dump(), messages=messages)
