import contextvars
import logging

from app.config import settings
from app.db.repositories.preferences import PreferencesRepository
from posthog import Posthog, identify_context
from starlette.requests import Request

logger = logging.getLogger(__name__)

# Posthog error tracking
POSTHOG_API_KEY = settings.posthog_api_key
if not POSTHOG_API_KEY:
    logger.debug("POSTHOG_API_KEY not defined. Posthog tracking will be disabled.")
posthog_client = Posthog(POSTHOG_API_KEY, host="https://us.i.posthog.com")


ai_session_id_var: contextvars.ContextVar[str | None] = contextvars.ContextVar(
    "ai_session_id", default=None
)


async def set_trace_id(trace_id: str):
    """
    Set the trace ID for llm analytics in Posthog.
    This needs to be called in an async function to prevent issues with contextvars.
    """
    ai_session_id_var.set(trace_id)


async def identify_middleware(request: Request, call_next):
    """
    Middleware to identify requests with Posthog.
    Users that opted out of tracking will not be identified.
    """

    token = request.cookies.get("token")
    if not token:
        return await call_next(request)

    repo = PreferencesRepository(token=token)
    preferences = await repo.read_own()
    if not preferences.enable_analytics:
        return await call_next(request)

    user_id = await repo.utils.subject_id

    # Wrap request in Posthog context.
    with posthog_client.new_context(fresh=True):
        identify_context(user_id)

        # Call next middleware or route.
        response = await call_next(request)

    # Return response outside of block.
    return response
