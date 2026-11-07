from app.db.repositories.match import MatchRepository
from app.shared.analytics import posthog_client


class RegDataChangeHook:
    async def evaluate(self, registration_id):
        """
        Re-index keywords from a changed registration.
        This only indexes it internally and does not require authorization.
        This also removes cached matches.
        """

        # Local import to prevent circular dependency.
        from app.db.repositories.registration import RegistrationRepository

        posthog_client.capture(
            "registration_data_changed", properties={"registration_id": registration_id}
        )

        reg_repo = RegistrationRepository()
        try:
            await reg_repo.regenerate_features(registration_id)
        except ValueError as e:
            posthog_client.capture_exception(
                e,
                properties={"registration_id": registration_id},
            )

        match_repo = MatchRepository()
        await match_repo.purge_matches(registration_id)
