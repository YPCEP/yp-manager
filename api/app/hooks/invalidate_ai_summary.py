class InvalidateSummaryHook:
    """
    Hook to invalidate the registration summary when data changes.
    """

    async def evaluate(self, registration_id: str):
        """
        Invalidate the summary for a registration.
        """
        # Local import to prevent circular dependency.
        from app.db.repositories.registration import RegistrationRepository

        repo = RegistrationRepository()
        await repo.purge_summaries(registration_id)
