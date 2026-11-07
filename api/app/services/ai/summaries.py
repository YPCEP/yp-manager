import json

from app.db.repositories.registration import (
    RegistrationRepository,
    RegistrationUpdateModel,
)
from app.services.ai.agents.registration import (
    ConciseSummary,
    registration_next_steps_agent,
    registration_summary_agent,
)
from app.services.ai.ai import AIService
from fastapi import HTTPException


class AISummaryService(AIService):
    """
    Service for AI generated summaries.
    """

    async def _get_data(self, registration_id: str) -> dict:
        registration = (
            await self._gql_query(
                """
                    query ($id: String!) {
                        registration(id: $id) {
                            id
                            status
                            role {name}
                            data
                            date
                            groups { name }
                            assignments {
                                id
                                parent { id data role {name} }
                                child { id data role {name} }
                            }
                            tasks {id name description category fields}
                            activities { id type {id name category description fields} data}
                            comments { id date content }
                        }
                    }
        """,
                {"id": registration_id},
            )
        ).data.get("registration")
        if not registration:
            raise HTTPException(404, "Registration not found")

        return registration

    async def summarize_registration(
        self, registration_id: str, concise: bool = False
    ) -> str | dict:
        """
        Summarize a registration's activities and assignments.
        """

        repo = RegistrationRepository(self.token)

        # Check permissions and allow_ai
        allowed = await repo.allows_ai(registration_id)
        if not allowed:
            return "AI features are not available or disabled."

        # Check cache
        registration = await repo.read(registration_id)
        if not registration:
            raise HTTPException(404, "Registration not found")

        cached_summary = (
            registration.summary_concise if concise else registration.summary
        )
        if cached_summary:
            return cached_summary

        summary_data = await self._get_data(registration_id)
        agent = await registration_summary_agent(concise=concise)
        result = await agent.run(json.dumps(summary_data))
        summary_value: ConciseSummary | str = result.output

        # Save new summary
        if concise:
            summary_value = summary_value.model_dump()

            await repo.update(
                RegistrationUpdateModel(
                    id=registration_id, summary_concise=summary_value
                )
            )
        else:
            await repo.update(
                RegistrationUpdateModel(id=registration_id, summary=summary_value)
            )

        return summary_value

    async def generate_next_steps(self, registration_id: str) -> str:
        """
        Generate next steps for a registration.
        """

        repo = RegistrationRepository(self.token)

        # Check permissions and allow_ai
        allowed = await repo.allows_ai(registration_id)
        if not allowed:
            return "AI features are not available or disabled."

        # Check cache
        registration = await repo.read(registration_id)
        if not registration:
            raise HTTPException(404, "Registration not found")

        if registration.next_steps:
            return registration.next_steps

        data = await self._get_data(registration_id)
        agent = await registration_next_steps_agent()
        result = await agent.run(json.dumps(data))

        next_steps_value = result.output

        # Save new next_steps
        await repo.update(
            RegistrationUpdateModel(id=registration_id, next_steps=next_steps_value)
        )

        return next_steps_value
