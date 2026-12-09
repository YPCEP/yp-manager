import json
from datetime import UTC, datetime
from typing import Literal

from app.db.repositories.registration import (
    RegistrationRepository,
    RegistrationUpdateModel,
)
from app.services.ai.agents.hint import hint_registration_agent
from app.services.ai.ai import AIService
from fastapi import HTTPException
from pydantic import BaseModel


class AIHint(BaseModel):
    title: str
    description: str
    resource_id: str
    resource_type: Literal["registration", "email"]


class AIHintService(AIService):
    async def get_registration_hints(self, registration_id: str) -> list[AIHint]:
        repo = RegistrationRepository(self.token)

        # Check permissions and allow_ai
        allowed = await repo.allows_ai(registration_id)
        if not allowed:
            return []

        registration = await repo.read(registration_id)
        if not registration:
            raise HTTPException(404, "Registration not found")

        if registration.hints:
            return [AIHint(**h) for h in registration.hints]

        # Get registration data.
        registration_data = (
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
        if not registration_data:
            raise HTTPException(404, "Registration not found")

        agent = await hint_registration_agent()
        results = (
            await agent.run(
                json.dumps(
                    {
                        "current_time": datetime.now(UTC).strftime("%Y-%m-%d %H:%M:%S"),
                        "registration": registration_data,
                    }
                )
            )
        ).output

        hints = [
            AIHint(
                title=result.title,
                description=result.description,
                resource_id=registration_id,
                resource_type="registration",
            )
            for result in results
        ]

        await repo.update_system(
            RegistrationUpdateModel(
                id=registration_id, hints=[h.model_dump() for h in hints]
            )
        )

        return hints
