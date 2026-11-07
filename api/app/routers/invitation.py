from app.routers.dependencies import TokenDep
from app.services.invitation import InvitationModel, InvitationService
from fastapi import APIRouter
from starlette.requests import Request

router = APIRouter(prefix="/invite", tags=["invitation"])


@router.post("/create/assignment")
async def create_assignment(request: Request, token: TokenDep, body: InvitationModel):
    return await InvitationService(token).create(invitation=body)
