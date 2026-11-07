from typing import Any, Dict, List

from app.routers.dependencies import TokenDep
from app.services.reports import ReportService
from fastapi import APIRouter
from starlette.requests import Request

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("/contacted")
async def get_contacted_status(
    request: Request, token: TokenDep
) -> List[Dict[str, Any]]:
    return await ReportService(token).get_contacted_status()


@router.get("/activity-timeline")
async def get_activity_timeline(
    request: Request, token: TokenDep
) -> List[Dict[str, Any]]:
    return await ReportService(token).get_activity_timeline()


@router.get("/general-status")
async def get_general_status(request: Request, token: TokenDep) -> List[Dict[str, Any]]:
    return await ReportService(token).get_general_status()
