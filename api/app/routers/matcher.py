from app.db.repositories.match import (
    MatchOutput,
    MatchRepository,
    MatchVote,
)
from app.routers.dependencies import TokenDep
from fastapi import APIRouter
from starlette.requests import Request

router = APIRouter(prefix="/matcher", tags=["matcher"])


@router.post("/vote")
async def vote(request: Request, token: TokenDep, body: MatchVote):
    return await MatchRepository(token).submit_feedback(vote=body)


@router.get("")
async def list_matches(request: Request, token: TokenDep) -> list[MatchOutput]:
    return await MatchRepository(token).list_matches()


@router.get("/me")
async def my_matches(request: Request, token: TokenDep) -> list[MatchOutput]:
    return await MatchRepository(token).my_matches()
