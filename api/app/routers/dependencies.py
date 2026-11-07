from typing import Annotated

from fastapi import Depends, Request


def get_token(request: Request) -> str | None:
    """
    Extract the session token cookie for a route.

    Services and repositories raise UnauthorizedError when it is
    missing or invalid.
    """
    return request.cookies.get("token")


TokenDep = Annotated[str | None, Depends(get_token)]
