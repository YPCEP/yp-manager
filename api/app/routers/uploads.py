from app.db.repositories.file import (
    FileModelPublic,
    FileUploadConfirmation,
    FileUploadSpec,
    PresignedUpload,
)
from app.routers.dependencies import TokenDep
from app.services.files import FilesService
from fastapi import APIRouter, File, UploadFile
from pydantic import BaseModel
from starlette.requests import Request

router = APIRouter(prefix="/upload", tags=["uploads"])


class PresignUploadRequest(BaseModel):
    """Files the client wants to upload directly to storage."""

    files: list[FileUploadSpec]


class ConfirmUploadRequest(BaseModel):
    """Objects the client uploaded directly and wants tracked."""

    files: list[FileUploadConfirmation]


class PresignedUrl(BaseModel):
    """A pre-signed URL for a single object."""

    url: str


@router.post("/registration/{registration_id}")
async def upload_registration_data(
    request: Request,
    token: TokenDep,
    registration_id: str,
    files: list[UploadFile] = File(...),
) -> list[str]:
    """Upload files through the API. Kept for system and form callers."""
    return await FilesService(token).upload_registration_data(registration_id, files)


@router.post("/registration/{registration_id}/presign")
async def presign_registration_uploads(
    request: Request,
    token: TokenDep,
    registration_id: str,
    body: PresignUploadRequest,
) -> list[PresignedUpload]:
    """Create pre-signed URLs so the client can upload files directly."""
    return await FilesService(token).presign_upload(registration_id, body.files)


@router.post("/registration/{registration_id}/confirm")
async def confirm_registration_uploads(
    request: Request,
    token: TokenDep,
    registration_id: str,
    body: ConfirmUploadRequest,
) -> list[FileModelPublic]:
    """Track files the client uploaded directly to storage."""
    return await FilesService(token).confirm_upload(registration_id, body.files)


@router.get("/url")
async def presign_file_download(
    request: Request,
    token: TokenDep,
    uri: str,
) -> PresignedUrl:
    """Create a pre-signed download URL for one file."""
    url = await FilesService(token).presign_download(uri)
    return PresignedUrl(url=url)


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
