from app.config import Environment, settings
from app.exceptions import UnauthorizedError
from app.routers.dependencies import TokenDep
from app.services.auth.authentication import AuthenticationService
from app.shared.limiter import limiter
from fastapi import APIRouter
from starlette.requests import Request
from starlette.responses import RedirectResponse

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/redirect/google")
async def redirect_google(request: Request, token: TokenDep) -> RedirectResponse:
    return await AuthenticationService(token).redirect_google(request=request)


@router.get("/callback/google")
async def auth_google(request: Request, token: TokenDep) -> RedirectResponse:
    if not request.query_params:
        # This route was likely accessed directly at this point
        raise UnauthorizedError("An unexpected error occurred")

    return await AuthenticationService(token).callback_google(request=request)


@router.get("/redirect/linkedin")
async def redirect_linkedin(request: Request, token: TokenDep) -> RedirectResponse:
    return await AuthenticationService(token).redirect_linkedin(request=request)


@router.get("/callback/linkedin")
async def auth_linkedin(request: Request, token: TokenDep) -> RedirectResponse:
    if not request.query_params:
        # This route was likely accessed directly at this point
        raise UnauthorizedError("An unexpected error occurred")

    return await AuthenticationService(token).callback_linkedin(request=request)


@router.get("/redirect/email")
@limiter.limit("1/minute")
async def redirect_email(request: Request, token: TokenDep) -> RedirectResponse:
    address = request.query_params.get("address")
    return await AuthenticationService(token).redirect_email(address=address)


@router.get("/callback/email")
async def callback_email(request: Request, token: TokenDep) -> "RedirectResponse":
    token = request.query_params.get("token")
    return await AuthenticationService(token).callback_email(token=token)


if settings.environment == Environment.DEVELOPMENT:

    @router.get("/callback/dev")
    async def auth_dev(request: Request, token: TokenDep) -> RedirectResponse:
        if not request.query_params:
            # This route was likely accessed directly at this point
            raise UnauthorizedError("An unexpected error occurred")

        return await AuthenticationService(token).callback_dev(
            token=request.query_params.get("token")
        )


@router.get("/logout")
async def logout() -> RedirectResponse:
    response = RedirectResponse("/")
    response.delete_cookie(key="token")
    return response


@router.delete("/account")
async def delete_account(request: Request, token: TokenDep) -> bool:
    return await AuthenticationService(token).delete_account()
