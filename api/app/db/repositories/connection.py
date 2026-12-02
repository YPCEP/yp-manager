from app.db.models import Registration, User
from app.db.models.connection import Connection
from app.db.repositories.base import DataModel, GenericRepository, QueryModel
from app.exceptions import ConflictError
from pydantic import BaseModel
from sqlalchemy import select


class ConnectionModel(DataModel):
    status: str = "pending"
    candidate_registration_id: str
    candidate_name: str
    summary: str | None
    message: str | None


class ConnectionRequestModel(BaseModel):
    candidate_registration_id: str
    message: str | None


class ConnectionUpdateModel(BaseModel):
    id: str
    status: str


class ConnectionQueryModel(QueryModel):
    incoming: bool | None = None


class ConnectionRepository(
    GenericRepository[ConnectionModel, ConnectionQueryModel, Connection]
):
    async def list(self, data: ConnectionQueryModel) -> list[ConnectionModel]:
        user_id = await self.utils.subject_id

        async with self.session() as session:
            stmt = select(Connection, Registration).join(
                Registration,
                Connection.candidate_registration_id == Registration.id,
            )

            if data is not None:
                # Incoming where we are the candidate.
                if data.incoming:
                    stmt = (
                        stmt.join(
                            User,
                            User.registration_id
                            == Connection.candidate_registration_id,
                        )
                        .where(Connection.status == "pending")
                        .where(User.id == user_id)
                    )

                # Outgoing, where we are the user.
                else:
                    stmt = stmt.where(Connection.user_id == user_id)

            results = (await session.execute(stmt)).all()

            output = []
            for connection, registration in results:
                # Get the first of first names.
                name = registration.data.get("First Name", "").strip().split(" ")[0]

                output.append(
                    ConnectionModel(
                        id=connection.id,
                        candidate_registration_id=connection.candidate_registration_id,
                        candidate_name=name,
                        summary=connection.summary,
                        message=connection.message,
                        status=connection.status,
                    )
                )

            await self.audit_log([model.id for model in output], "connection", "read")
            return output

    async def request(self, data: ConnectionRequestModel) -> None:
        """
        Request a connection with the candidate.
        Will fail if a pending/approved/denied connection exists.
        """
        user_id = await self.utils.subject_id

        async with self.session() as session:
            stmt = (
                select(Connection)
                .where(Connection.user_id == user_id)
                .where(
                    Connection.candidate_registration_id
                    == data.candidate_registration_id
                )
                .limit(1)
            )
            conn = await session.scalar(stmt)

            if not conn:
                raise ValueError("Connection not found")

            if conn.status != "watching":
                raise ConflictError("Connection already exists")

            conn.status = "pending"
            conn.message = data.message

            await session.commit()

            await self.audit_log(conn.id, "connection", "request")

    async def watch(self, candidate_registration_id: str, summary: str) -> str:
        """
        Creates a watching connection to a candidate.
        """
        user_id = await self.utils.subject_id

        async with self.session() as session:
            stmt = select(Connection).where(
                Connection.user_id == user_id,
                Connection.candidate_registration_id == candidate_registration_id,
            )
            existing = await session.scalar(stmt)
            if existing:
                return "Connection request already exists."

            connection = Connection(
                user_id=user_id,
                candidate_registration_id=candidate_registration_id,
                summary=summary,
                status="watching",
            )
            session.add(connection)
            await session.commit()

            await self.audit_log(connection.id, "connection", "create")
            return "Successfully created connection."
