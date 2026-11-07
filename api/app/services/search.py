from typing import List

from app.db.data_utils import DataUtils
from app.db.repositories.registration import (
    RegistrationNameSearchModel,
    RegistrationRepository,
)


class SearchService(DataUtils):
    def __init__(self, token: str | None = None):
        super().__init__(token)
        self.repo = RegistrationRepository(token)

    async def search_by_name(
        self, query: str, limit: int = 10
    ) -> List[RegistrationNameSearchModel]:
        # Raises UnauthorizedError when no valid token is supplied.
        await self.subject_id

        return await self.repo.search_by_name(query, limit)
