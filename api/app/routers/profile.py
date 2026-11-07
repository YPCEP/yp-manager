from app.routers.dependencies import TokenDep
from app.services.profile import ProfileService
from fastapi import APIRouter
from starlette.requests import Request

router = APIRouter(prefix="/profile", tags=["profile"])


@router.get("/{registration_id}")
async def get_public_profile(
    request: Request, token: TokenDep, registration_id: str
) -> dict:
    return await ProfileService(token).get_public_profile(registration_id)
