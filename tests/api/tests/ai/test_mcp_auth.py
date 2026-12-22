from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import jwt
import pytest
from app.config import settings
from app.exceptions import UnauthorizedError
from app.mcp.auth import SessionTokenVerifier
from app.mcp.tools import _context


def _token(
    user_id: str | None = "tester", offset: timedelta = timedelta(days=1)
) -> str:
    """Create a session JWT like the auth service does."""
    payload = {"exp": datetime.now(UTC) + offset}
    if user_id is not None:
        payload["user_id"] = user_id
    return jwt.encode(payload, key=settings.session_key, algorithm="HS256")


@pytest.mark.asyncio
async def test_valid_session_token_is_accepted():
    access = await SessionTokenVerifier().verify_token(_token())

    assert access is not None
    assert access.subject == "tester"
    assert access.scopes == ["assistant"]


@pytest.mark.asyncio
async def test_expired_session_token_is_rejected():
    access = await SessionTokenVerifier().verify_token(
        _token(offset=timedelta(days=-1))
    )

    assert access is None


@pytest.mark.asyncio
async def test_token_without_user_is_rejected():
    access = await SessionTokenVerifier().verify_token(_token(user_id=None))

    assert access is None


@pytest.mark.asyncio
async def test_malformed_token_is_rejected():
    access = await SessionTokenVerifier().verify_token("not-a-jwt")

    assert access is None


def test_context_reads_bearer_token():
    request = SimpleNamespace(headers={"authorization": "Bearer abc123"})

    context = _context(request)

    assert context.deps.token == "abc123"


def test_context_requires_bearer_token():
    request = SimpleNamespace(headers={})

    with pytest.raises(UnauthorizedError):
        _context(request)
