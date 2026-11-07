from app.db.data_utils import DataUtils
from app.db.repositories.registration import RegistrationRepository


class ProfileService(DataUtils):
    def __init__(self, token: str):
        super().__init__(token)
        self.repo = RegistrationRepository(token)

    async def get_public_profile(self, registration_id: str) -> dict:
        # Raises UnauthorizedError when no valid token is supplied.
        await self.subject_id

        return await self.repo.read_public(registration_id)
