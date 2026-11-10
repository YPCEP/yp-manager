from datetime import datetime
from typing import Literal

from app.routers.dependencies import TokenDep
from app.services.ai.chat import (
    CHAT_TYPES,
    AIChatService,
    ChatContext,
    ChatMessage,
    ChatSummary,
)
from app.services.ai.chat_admin import (
    AdminChatDetail,
    AdminChatSummary,
    AIChatAdminService,
)
from app.services.ai.hint import AIHint, AIHintService
from app.services.ai.summaries import AISummaryService
from app.services.ai.task import AITask, AITaskService
from fastapi import APIRouter
from pydantic import BaseModel
from starlette.requests import Request
from starlette.responses import StreamingResponse

router = APIRouter(prefix="/ai", tags=["ai"])


class ChatRequest(BaseModel):
    message: str
    chat_id: str | None = None
    context: list[ChatContext] | None = None


@router.post("/chat/{chat_type}")
async def chat(
    request: Request,
    token: TokenDep,
    chat_type: Literal[*CHAT_TYPES],
    body: ChatRequest,
) -> StreamingResponse:
    return await AIChatService(token=token, chat_type=chat_type).chat(
        chat_id=body.chat_id, message=body.message, context=body.context
    )


@router.get("/chats/{chat_type}")
async def list_chats(
    request: Request,
    token: TokenDep,
    chat_type: Literal[*CHAT_TYPES],
    search_term: str | None = None,
) -> list[ChatSummary]:
    return await AIChatService(token=token, chat_type=chat_type).list_chats(
        search_term=search_term
    )


@router.get("/chats/{chat_type}/{chat_id}")
async def get_chat(
    request: Request, token: TokenDep, chat_type: Literal[*CHAT_TYPES], chat_id: str
) -> list[ChatMessage]:
    return await AIChatService(
        token=token,
        chat_type=chat_type,
    ).get_chat(chat_id=chat_id)


@router.get("/admin/chats")
async def admin_list_chats(
    request: Request,
    token: TokenDep,
    chat_type: str | None = None,
    user_id: str | None = None,
    search_term: str | None = None,
    limit: int = 50,
    start: int = 0,
) -> list[AdminChatSummary]:
    """List every user's AI chats. Requires the admin panel feature."""
    return await AIChatAdminService(token).list_chats(
        chat_type=chat_type,
        user_id=user_id,
        search_term=search_term,
        limit=limit,
        start=start,
    )


@router.get("/admin/chats/{chat_id}")
async def admin_get_chat(
    request: Request, token: TokenDep, chat_id: str
) -> AdminChatDetail:
    """Read one AI chat with full tool call debug data. Requires the admin panel feature."""
    return await AIChatAdminService(token).get_chat(chat_id=chat_id)


@router.get("/registrations/{registration_id}/summary")
async def summarize_registration(
    request: Request, token: TokenDep, registration_id: str
) -> str | dict:
    concise = bool(request.query_params.get("concise", "false") == "true")
    return await AISummaryService(token=token).summarize_registration(
        registration_id, concise
    )


@router.get("/registrations/{registration_id}/next-steps")
async def generate_next_steps(
    request: Request, token: TokenDep, registration_id: str
) -> str:
    return await AISummaryService(token=token).generate_next_steps(registration_id)


@router.get("/hints/tasks")
async def list_tasks(request: Request, token: TokenDep) -> list[AITask]:
    return await AITaskService(token=token).get_tasks()


@router.get("/hints/tasks/{task_id}")
async def get_task(request: Request, token: TokenDep, task_id: str) -> AITask | None:
    return await AITaskService(token=token).get_task(task_id)


@router.get("/hints/registration/{registration_id}")
async def registration_hint(
    request: Request, token: TokenDep, registration_id: str
) -> list[AIHint]:
    return await AIHintService(token=token).get_registration_hints(registration_id)


class TaskCompletionRequest(BaseModel):
    completed: bool


@router.post("/hints/tasks/{task_id}/complete")
async def complete_task(
    request: Request, token: TokenDep, task_id: str, body: TaskCompletionRequest
):
    await AITaskService(token=token).set_task_completion(task_id, body.completed)
    return {"status": "ok"}
