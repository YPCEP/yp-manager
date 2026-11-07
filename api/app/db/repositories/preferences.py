from app.db.models import Preferences, PreferencesHistory
from app.db.repositories.base import DataModel, GenericRepository, QueryModel
from sqlalchemy import select


class PreferenceModel(DataModel):
    email_types: list[str] | None = None
    enable_analytics: bool | None = None
    allow_ai: bool | None = None


class PreferencesQueryModel(QueryModel):
    pass


class PreferencesRepository(
    GenericRepository[PreferenceModel, PreferencesQueryModel, Preferences]
):
    async def read_own(self) -> PreferenceModel:
        user_id = await self.utils.subject_id

        async with self.session() as session:
            stmt = select(Preferences).where(Preferences.user_id == user_id)
            db_preferences = await session.scalar(stmt)
            if db_preferences:
                email_types = db_preferences.email_types
                enable_analytics = db_preferences.enable_analytics
                allow_ai = db_preferences.allow_ai
            else:
                email_types = []
                enable_analytics = False
                allow_ai = True

            return PreferenceModel(
                email_types=email_types,
                enable_analytics=enable_analytics,
                allow_ai=allow_ai,
            )

    async def update(self, preferences: PreferenceModel) -> bool:
        user_id = await self.utils.subject_id

        async with self.session() as session:
            stmt = select(Preferences).where(Preferences.user_id == user_id)
            db_preferences = await session.scalar(stmt)
            if not db_preferences:
                db_preferences = Preferences(user_id=user_id)
                session.add(db_preferences)

            has_changes = False

            if preferences.email_types is not None:
                db_preferences.email_types = preferences.email_types
                has_changes = True

            if preferences.enable_analytics is not None:
                db_preferences.enable_analytics = preferences.enable_analytics
                has_changes = True

            if preferences.allow_ai is not None:
                db_preferences.allow_ai = preferences.allow_ai
                has_changes = True

            if has_changes:
                # noinspection PyTypeChecker
                db_history = PreferencesHistory(
                    user_id=db_preferences.user_id,
                    email_types=db_preferences.email_types,
                    enable_analytics=db_preferences.enable_analytics,
                    allow_ai=db_preferences.allow_ai,
                    orig_id=db_preferences.id,
                    modified_by=user_id,
                )
                session.add(db_history)

            await session.commit()

        return True
