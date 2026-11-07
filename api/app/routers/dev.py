from app.config import Environment, settings
from app.db.repositories.registration import RegistrationRepository
from app.routers.dependencies import TokenDep
from fastapi import APIRouter

router = APIRouter(prefix="/dev", tags=["dev"])

if settings.environment == Environment.DEVELOPMENT:

    @router.post("/registrations/{role_id}")
    async def create_dev_registration(role_id: str, data: dict, token: TokenDep) -> str:
        """
        Creates a registration for development and e2e tests.

        This bypasses the registration form UI, so tests can seed data on demand.
        Only available in the development environment.
        """
        return await RegistrationRepository(token=token).create_from_data(
            role_id=role_id, data=data
        )
