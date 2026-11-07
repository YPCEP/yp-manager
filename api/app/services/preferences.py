from app.db.repositories.preferences import (
    PreferenceModel,
    PreferencesRepository,
)


class PreferencesService:
    def __init__(self, token: str | None = None):
        self.token = token
        self.repo = PreferencesRepository(token)

    async def get_preferences(self) -> PreferenceModel:
        return await self.repo.read_own()

    async def update_preferences(self, preferences: PreferenceModel):
        return await self.repo.update(preferences)
