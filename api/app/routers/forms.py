from app.routers.dependencies import TokenDep
from app.services.forms import FormService
from app.services.forms.forms import OpenGroup
from app.shared.limiter import limiter
from fastapi import APIRouter
from starlette.requests import Request

router = APIRouter(prefix="/forms", tags=["forms"])


@router.get("/check-email")
@limiter.limit("20/minute")
async def check_email_get(request: Request, token: TokenDep, email: str = "") -> bool:
    """
    Check if a registration already exists for the given email.
    """
    return await FormService.check_email(email)


@router.get("/groups")
async def get_open_groups() -> list[OpenGroup]:
    return await FormService.get_open_groups()


@router.post("/register/{role_id}")
async def submit_registration(
    request: Request, token: TokenDep, role_id: str, group_id: str
) -> bool | dict:
    data = await request.form()
    return await FormService().submit_registration(
        role_id=role_id, group_id=group_id, data=data
    )


@router.post("/registerRepresented/{role_id}")
async def submit_represented_registration(
    request: Request, token: TokenDep, role_id: str, group_id: str
) -> dict:
    """
    Submit a registration on behalf of someone else.
    This requires an authenticated session.
    """
    data = await request.form()
    return await FormService().submit_represented_registration(
        role_id=role_id,
        group_id=group_id,
        data=data,
        token=token,
    )


@router.post("/registerImported/{role_id}")
async def create_imported_registration(
    request: Request, token: TokenDep, role_id: str, body: dict
) -> str:
    return await FormService().create_imported_registration(
        role_id=role_id, data=body, token=token
    )


@router.post("/registerBlank/{role_id}")
@limiter.limit("5/minute")
async def create_blank_registration(
    request: Request, token: TokenDep, role_id: str
) -> str:
    return await FormService().create_blank_registration(role_id=role_id, token=token)
