from app.db.data_utils import DataUtils
from app.db.repositories.connection import (
    ConnectionModel,
    ConnectionQueryModel,
    ConnectionRepository,
    ConnectionRequestModel,
    ConnectionUpdateModel,
)


class ConnectService(DataUtils):
    def __init__(self, token: str):
        DataUtils.__init__(self, token)

        self.token = token
        self.repo = ConnectionRepository(token)

    async def list_connections(self) -> list[ConnectionModel]:
        return await self.repo.list(ConnectionQueryModel())

    async def request_connection(
        self, candidate_registration_id: str, message: str
    ) -> None:
        """
        Request a connection with the candidate.
        Will fail if a pending/approved/denied connection exists.
        """
        return await self.repo.request(
            ConnectionRequestModel(
                candidate_registration_id=candidate_registration_id, message=message
            )
        )

    async def list_incoming_requests(self) -> list[ConnectionModel]:
        """
        List connection requests from other users.
        """
        return await self.repo.list(ConnectionQueryModel(incoming=True))

    async def approve_connection(self, connection_id: str) -> None:
        """
        Approve an incoming connection request.
        """
        return await self.repo.update(
            ConnectionUpdateModel(id=connection_id, status="connected")
        )

    async def deny_connection(self, connection_id: str) -> None:
        """
        Deny an incoming connection request.
        """
        return await self.repo.update(
            ConnectionUpdateModel(id=connection_id, status="denied")
        )
