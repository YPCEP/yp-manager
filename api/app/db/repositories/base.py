import typing
from abc import ABC, abstractmethod
from typing import get_args, get_origin

from app.db.data_utils import DataUtils
from app.exceptions import UnauthorizedError
from app.shared.db import DBCore
from pydantic import BaseModel, ConfigDict
from sqlalchemy import delete, select, update


class BaseRepository(DBCore, ABC):
    """
    Contract for all repositories.

    Implementations should narrow the signatures with their data model
    and query model generics.
    """

    @abstractmethod
    def create(self, obj) -> str | None:
        """Create an object from a data model. Returns its ID if it has one."""

    @abstractmethod
    def read(self, id: str):
        """Read an object by ID, authorized for the current subject."""

    @abstractmethod
    def update(self, obj) -> None:
        """Write changes from a data model to the database."""

    @abstractmethod
    def delete(self, id: str) -> bool:
        """Delete an object by ID. Returns whether a row was deleted."""

    @abstractmethod
    def list(self, query) -> list:
        """List objects filtered by a query model."""


class DataModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str | None = None


class QueryModel(BaseModel):
    limit: int = 0
    start: int = 0


class GenericRepository[DM, QM, DB](BaseRepository):
    """
    Generic repository class that implements basic CRUD operations.

    DB: DataModel
    QM: QueryModel
    DB: SQLAlchemy table model
    """

    def __init__(self, token: str | None = None):
        self._token = token

    def __init_subclass__(cls, **kwargs):
        """
        Use the generic arguments of the subclass to populate the DM, QM, and DB classes.
        """
        super().__init_subclass__(**kwargs)

        for base in getattr(cls, "__orig_bases__", []):
            if get_origin(base) is GenericRepository:
                args = get_args(base)
                if args:
                    cls.dm_cls = args[0]
                    cls.qm_cls = args[1]
                    cls.db_cls = args[2]

    @property
    def token(self):
        if not self._token:
            raise UnauthorizedError("Missing authentication token")

        return self._token

    @property
    def utils(self) -> DataUtils:
        return DataUtils(self.token)

    async def create(self, obj: DM) -> str | None:
        """
        Create a row from a data model.
        Returns the new row's ID if the table has one.
        """
        async with self.session() as session:
            db_obj = self.db_cls(**obj.model_dump(exclude_unset=True))
            session.add(db_obj)
            await session.commit()

            if hasattr(db_obj, "id"):
                return db_obj.id

            return None

    async def multi_create(self, objs: list[DM]) -> list[str]:
        out_ids = []

        async with self.session() as session:
            for obj in objs:
                db_obj = self.db_cls(**obj.model_dump(exclude_unset=True))
                session.add(db_obj)

                if hasattr(db_obj, "id"):
                    out_ids.append(db_obj.id)

            await session.commit()

        if len(out_ids) > 0:
            return out_ids

        return []

    async def read(self, id: str) -> DM | None:
        stmt = select(self.db_cls).where(self.db_cls.id == id)
        async with self.session() as session:
            result = await session.scalar(stmt)
            if result:
                return self.dm_cls.model_validate(result)
            return None

    async def multi_read(self, ids: list[str]) -> list[DM | None]:
        stmt = select(self.db_cls).where(self.db_cls.id.in_(ids))
        async with self.session() as session:
            results = await session.scalars(stmt)
            outputs = {}
            for result in results:
                data = self.dm_cls.model_validate(result)
                outputs[data.id] = data
            return [outputs.get(id_, None) for id_ in ids]

    async def update(self, obj: DM | typing.Any) -> DM:
        stmt = (
            update(self.db_cls)
            .where(self.db_cls.id == obj.id)
            .values(**obj.model_dump(exclude_unset=True))
        )
        async with self.session() as session:
            await session.execute(stmt)
            await session.commit()
            return obj

    async def delete(self, id: str) -> bool:
        stmt = delete(self.db_cls).where(self.db_cls.id == id)
        async with self.session() as session:
            result = await session.execute(stmt)
            await session.commit()
            return result.rowcount > 0

    async def list(self, query: QM) -> list[DM]:
        """
        List rows with offset pagination.
        Rows are ordered by creation date so pages stay stable across
        queries; subclasses that override list() should keep a
        deterministic ordering for the same reason.
        """
        stmt = select(self.db_cls)
        if hasattr(self.db_cls, "created_date"):
            stmt = stmt.order_by(self.db_cls.created_date.desc(), self.db_cls.id)
        stmt = stmt.offset(query.start)
        if query.limit > 0:
            stmt = stmt.limit(query.limit)
        async with self.session() as session:
            results = await session.scalars(stmt)
            return [self.dm_cls.model_validate(r) for r in results]
