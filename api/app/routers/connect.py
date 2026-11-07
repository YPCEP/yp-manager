from app.routers.dependencies import TokenDep
from app.services.connect import ConnectionModel, ConnectService
from fastapi import APIRouter
from pydantic import BaseModel
from starlette.requests import Request

router = APIRouter(prefix="/connect", tags=["connect"])


class RequestConnectionInput(BaseModel):
    candidate_registration_id: str
    message: str


@router.get("")
async def list_connections(request: Request, token: TokenDep) -> list[ConnectionModel]:
    return await ConnectService(token).list_connections()


@router.post("/request")
async def request_connection(
    request: Request, token: TokenDep, body: RequestConnectionInput
) -> None:
    await ConnectService(token).request_connection(
        body.candidate_registration_id, body.message
    )


@router.get("/incoming")
async def list_incoming_requests(
    request: Request, token: TokenDep
) -> list[ConnectionModel]:
    return await ConnectService(token).list_incoming_requests()


@router.post("/{connection_id}/approve")
async def approve_connection(
    request: Request, token: TokenDep, connection_id: str
) -> None:
    await ConnectService(token).approve_connection(connection_id)


@router.post("/{connection_id}/deny")
async def deny_connection(
    request: Request, token: TokenDep, connection_id: str
) -> None:
    await ConnectService(token).deny_connection(connection_id)
