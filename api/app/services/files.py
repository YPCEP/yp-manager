from app.db.repositories.file import (
    FileModelPublic,
    FileQueryModel,
    FileRepository,
    FileUploadConfirmation,
    FileUploadSpec,
    PresignedUpload,
)
from app.shared.ai import AICore
from starlette.datastructures import UploadFile


class FilesService:
    def __init__(self, token):
        self.token = token
        self.repo = FileRepository(token)

    async def upload_registration_data(
        self, registration_id: str, files: list[UploadFile]
    ) -> list[str]:
        return await self.repo.create(registration_id, files)

    async def presign_upload(
        self, registration_id: str, files: list[FileUploadSpec]
    ) -> list[PresignedUpload]:
        return await self.repo.presign_upload(registration_id, files)

    async def confirm_upload(
        self, registration_id: str, uploads: list[FileUploadConfirmation]
    ) -> list[FileModelPublic]:
        return await self.repo.confirm_upload(registration_id, uploads)

    async def presign_download(self, uri: str) -> str:
        return await self.repo.presign_download(uri)

    async def search(self, search_term: str, limit: int = 10) -> list[FileModelPublic]:
        embeddings = await AICore().create_embedding(search_term)
        return await self.repo.list(FileQueryModel(embeddings=embeddings, limit=limit))

    async def get_registration_files(
        self, registration_id: str
    ) -> list[FileModelPublic]:
        return await self.repo.list(FileQueryModel(registration_ids=registration_id))

    async def delete_file(self, file_id: str):
        return await self.repo.delete(file_id)
