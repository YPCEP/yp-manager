from app.routers.dependencies import TokenDep
from app.services.preferences import (
    PreferenceModel,
    PreferencesService,
)
from fastapi import APIRouter
from starlette.requests import Request

router = APIRouter(prefix="/preferences", tags=["preferences"])


@router.get("")
async def get_preferences(request: Request, token: TokenDep) -> PreferenceModel:
    return await PreferencesService(token).get_preferences()


@router.post("")
async def update_preferences(request: Request, token: TokenDep, body: PreferenceModel):
    return await PreferencesService(token).update_preferences(body)
