import logging
from typing import Any

from app.exceptions import AppException
from pydantic_ai import RunContext, ToolCallPart, ToolDefinition, ToolFailed
from pydantic_ai.capabilities import Hooks
from starlette.exceptions import HTTPException

logger = logging.getLogger(__name__)

# User-facing messages keyed by status code, so tool failures stay actionable
# without exposing internal details or sensitive data.
_HTTP_ERROR_MESSAGES = {
    401: "Your session is no longer authorized. Please sign in again.",
    403: "You do not have permission to access that information.",
    404: "The requested information could not be found.",
    409: "The request conflicted with the current state. Please refresh and retry.",
    422: "The request could not be processed because some information was invalid.",
    429: "Too many requests were made. Please wait a moment and retry.",
}


def _safe_error_message(error: HTTPException | AppException) -> str:
    """
    Build a user-facing message for an HTTP or domain error.
    """
    status_code = error.status_code
    if status_code in _HTTP_ERROR_MESSAGES:
        return _HTTP_ERROR_MESSAGES[status_code]
    if status_code >= 500:
        return "The service is temporarily unavailable. Please try again later."
    return "The requested action could not be completed."


async def _convert_tool_error(
    ctx: RunContext,
    *,
    call: ToolCallPart,
    tool_def: ToolDefinition,
    args: dict[str, Any],
    error: Exception,
) -> Any:
    """
    Convert HTTP and domain errors into failed tool results for the model.
    """
    if isinstance(error, (HTTPException, AppException)):
        detail = getattr(error, "detail", str(error))
        logger.warning(
            "Tool %s failed with HTTP %s: %s",
            call.tool_name,
            error.status_code,
            detail,
        )
        raise ToolFailed(_safe_error_message(error))

    raise error


def tool_error_hooks() -> Hooks:
    """
    Create hooks that report HTTP tool failures to the assistant.
    """
    hooks = Hooks()
    hooks.on.tool_execute_error(_convert_tool_error)
    return hooks
