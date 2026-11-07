from typing import List

from app.db.repositories.registration import RegistrationNameSearchModel
from app.routers.dependencies import TokenDep
from app.services.search import SearchService
from fastapi import APIRouter
from starlette.requests import Request

router = APIRouter(prefix="/search", tags=["search"])


@router.get("/name", response_model=List[RegistrationNameSearchModel])
async def search_by_name(
    request: Request, token: TokenDep, query: str = "", limit: int = 10
):
    return await SearchService(token).search_by_name(query, limit)
