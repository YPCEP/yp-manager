from app.db.repositories.file import (
    FileModelPublic,
    FileQueryModel,
    FileRepository,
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

    async def search(self, search_term: str, limit: int = 10) -> list[FileModelPublic]:
        embeddings = await AICore().create_embedding(search_term)
        return await self.repo.list(FileQueryModel(embeddings=embeddings, limit=limit))

    async def get_registration_files(
        self, registration_id: str
    ) -> list[FileModelPublic]:
        return await self.repo.list(FileQueryModel(registration_ids=registration_id))

    async def delete_file(self, file_id: str):
        return await self.repo.delete(file_id)
