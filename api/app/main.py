import logging
from contextlib import asynccontextmanager

from app.config import Environment, settings
from app.config_logging import setup_logging
from app.exceptions import AppException, UnauthorizedError
from app.gql.contexts import GraphQLContextMixin
from app.gql.schemas import schema
from app.mcp import (
    MCP_MOUNT_PATH,
    MCPPathMiddleware,
    load_instructions,
    mcp_app,
    mcp_server,
    set_instructions,
)
from app.mcp.discovery import build_discovery_routes
from app.mcp.oauth_routes import router as mcp_oauth_router
from app.routers.ai import router as ai_router
from app.routers.auth import router as auth_router
from app.routers.connect import router as connect_router
from app.routers.dev import router as dev_router
from app.routers.invitation import router as invite_router
from app.routers.matcher import router as matcher_router
from app.routers.preferences import router as preferences_router
from app.routers.profile import router as profile_router
from app.routers.reports import router as reports_router
from app.routers.search import router as search_router
from app.routers.uploads import router as uploads_router
from app.shared.analytics import identify_middleware, posthog_client
from app.shared.limiter import limiter
from fastapi import FastAPI
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from starlette.middleware.sessions import SessionMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, RedirectResponse
from strawberry.fastapi import GraphQLRouter

setup_logging()

is_dev = settings.environment == Environment.DEVELOPMENT
graphql_app = GraphQLRouter(
    schema,
    context_getter=GraphQLContextMixin,
    graphql_ide=("graphiql" if is_dev else None),
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Load the MCP instructions here, on the running event loop. Doing it at
    # import time would query the database on a throwaway loop and leave a
    # pooled connection that this loop cannot use.
    set_instructions(mcp_server, await load_instructions())

    # Starlette does not run the lifespan of a mounted application, so the
    # MCP session manager has to be started here.
    async with mcp_server.session_manager.run():
        yield


app = FastAPI(
    lifespan=lifespan,
    docs_url="/docs" if is_dev else None,
    redoc_url="/redoc" if is_dev else None,
    openapi_url="/openapi.json" if is_dev else None,
)

app.include_router(graphql_app, prefix="/graphql")
app.include_router(ai_router)
app.include_router(auth_router)
app.include_router(uploads_router)
app.include_router(matcher_router)
app.include_router(connect_router)
app.include_router(dev_router)
app.include_router(invite_router)
app.include_router(preferences_router)
app.include_router(profile_router)
app.include_router(reports_router)
app.include_router(search_router)

# Authenticated Model Context Protocol server. The consent routes and the
# origin-root discovery documents are registered before the mount so they
# take precedence over the mounted MCP app's fallback routing.
app.include_router(mcp_oauth_router)
for discovery_route in build_discovery_routes():
    app.router.routes.append(discovery_route)
app.add_middleware(MCPPathMiddleware)
app.mount(MCP_MOUNT_PATH, mcp_app)

# Supress PyCharm warning bug
# noinspection PyTypeChecker
app.add_middleware(SessionMiddleware, secret_key=settings.session_key)

# Rate limiting
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)


# Domain exceptions from the data layer.
@app.exception_handler(AppException)
async def app_exception_handler(_, exc: AppException):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


# Posthog error tracking
if settings.environment != Environment.DEVELOPMENT:

    @app.exception_handler(Exception)
    async def http_exception_handler(_, exc):
        logging.exception("Unhandled exception")
        posthog_client.capture_exception(exc)
        return JSONResponse(
            status_code=500, content={"message": "Internal server error."}
        )


@app.middleware("http")
async def identify(request: Request, call_next):
    try:
        # Identify the user for posthog, while respecting analytics preferences.
        # TODO: This queries the user's preferences in the database on every
        # request, even for static assets and unauthenticated calls. Cache the
        # analytics preference on the session or in memory. This is a
        # performance issue, not a correctness one.
        return await identify_middleware(request, call_next)
    except UnauthorizedError:
        response = RedirectResponse(url="/")
        response.delete_cookie("token")
        return response


@app.get("/health")
async def health():
    return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="localhost", log_level="info", reload=True)
