from app.config import Environment, settings
from app.exceptions import UnauthorizedError
from app.routers.dependencies import TokenDep
from app.services.auth.authentication import AuthenticationService
from app.shared.limiter import limiter
from fastapi import APIRouter
from slowapi.util import get_remote_address
from starlette.requests import Request
from starlette.responses import RedirectResponse

router = APIRouter(prefix="/auth", tags=["auth"])


def _email_rate_key(request: Request) -> str:
    """
    Rate limit magic-link requests by recipient address.

    Keying on the recipient protects a target mailbox even when the client
    address is spoofed through a forwarded-for header.
    """
    address = request.query_params.get("address")
    if address:
        return address.strip().lower()

    return get_remote_address(request)


@router.get("/redirect/google")
@limiter.limit("20/minute")
async def redirect_google(request: Request) -> RedirectResponse:
    return await AuthenticationService().redirect_google(request=request)


@router.get("/callback/google")
@limiter.limit("20/minute")
async def auth_google(request: Request) -> RedirectResponse:
    if not request.query_params:
        # This route was likely accessed directly at this point
        raise UnauthorizedError("An unexpected error occurred")

    return await AuthenticationService().callback_google(request=request)


@router.get("/redirect/linkedin")
@limiter.limit("20/minute")
async def redirect_linkedin(request: Request) -> RedirectResponse:
    return await AuthenticationService().redirect_linkedin(request=request)


@router.get("/callback/linkedin")
@limiter.limit("20/minute")
async def auth_linkedin(request: Request) -> RedirectResponse:
    if not request.query_params:
        # This route was likely accessed directly at this point
        raise UnauthorizedError("An unexpected error occurred")

    return await AuthenticationService().callback_linkedin(request=request)


@router.get("/redirect/email")
@limiter.limit("1/minute")
@limiter.limit("5/hour", key_func=_email_rate_key)
async def redirect_email(request: Request) -> RedirectResponse:
    address = request.query_params.get("address")
    return await AuthenticationService().redirect_email(address=address)


@router.get("/callback/email")
@limiter.limit("10/minute")
async def callback_email(request: Request) -> "RedirectResponse":
    token = request.query_params.get("token")
    return await AuthenticationService().callback_email(token=token)


if settings.environment == Environment.DEVELOPMENT:

    @router.get("/callback/dev")
    async def auth_dev(request: Request) -> RedirectResponse:
        if not request.query_params:
            # This route was likely accessed directly at this point
            raise UnauthorizedError("An unexpected error occurred")

        return await AuthenticationService().callback_dev(
            token=request.query_params.get("token")
        )


@router.get("/logout")
async def logout() -> RedirectResponse:
    response = RedirectResponse("/")
    response.delete_cookie(key="token")
    return response


@router.delete("/account")
@limiter.limit("5/minute")
async def delete_account(request: Request, token: TokenDep) -> bool:
    return await AuthenticationService(token).delete_account()
