from app.db.repositories.file import FileModelPublic
from app.routers.dependencies import TokenDep
from app.services.files import FilesService
from fastapi import APIRouter, File, UploadFile
from starlette.requests import Request

router = APIRouter(prefix="/upload", tags=["uploads"])


@router.post("/registration/{registration_id}")
async def upload_registration_data(
    request: Request,
    token: TokenDep,
    registration_id: str,
    files: list[UploadFile] = File(...),
) -> list[str]:
    return await FilesService(token).upload_registration_data(registration_id, files)


@router.get("/search")
async def search_files(
    request: Request, token: TokenDep, query: str, limit: int = 10
) -> list[FileModelPublic]:
    return await FilesService(token).search(query, limit)


@router.get("/registration/{registration_id}")
async def get_registration_files(
    request: Request, token: TokenDep, registration_id: str
) -> list[FileModelPublic]:
    return await FilesService(token).get_registration_files(registration_id)


@router.delete("/{file_id}")
async def delete_file(request: Request, token: TokenDep, file_id: str):
    return await FilesService(token).delete_file(file_id)
