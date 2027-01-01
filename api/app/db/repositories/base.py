import contextvars
import functools
import types
import typing
import warnings
from abc import ABC, abstractmethod
from typing import get_args, get_origin

from app.config import settings
from app.db.data_utils import DataUtils
from app.exceptions import UnauthorizedError
from app.shared.db import DBCore
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select

audit_has_logged_var: contextvars.ContextVar[bool] = contextvars.ContextVar(
    "audit_has_logged", default=False
)


def no_audit(func):
    """Mark a repository method as exempt from the audit-log guard."""
    func.__no_audit__ = True
    return func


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
        """..."""
        super().__init_subclass__(**kwargs)

        for base in getattr(cls, "__orig_bases__", []):
            if get_origin(base) is GenericRepository:
                args = get_args(base)
                if args:
                    cls.dm_cls = args[0]
                    cls.qm_cls = args[1]
                    cls.db_cls = args[2]

        for name, raw_method in list(cls.__dict__.items()):
            if (
                not isinstance(raw_method, types.FunctionType)
                or getattr(raw_method, "__no_audit__", False)
                or name.startswith("_")
                or name in ["token", "utils"]
            ):
                continue

            @functools.wraps(raw_method)
            async def wrapped_method(
                wrp_self,
                *wrp_args,
                _method=raw_method,
                _name=name,
                **wrp_kwargs,
            ):
                audit_has_logged_var.set(False)
                result = await _method(wrp_self, *wrp_args, **wrp_kwargs)

                if not audit_has_logged_var.get():
                    warnings.warn(
                        f"Method {_name} in {cls.__name__} did not audit log!",
                        stacklevel=2,
                    )
                return result

            setattr(cls, name, wrapped_method)

    @property
    def token(self):
        if not self._token:
            raise UnauthorizedError("Missing authentication token")

        return self._token

    @property
    def utils(self) -> DataUtils:
        return DataUtils(self.token)

    async def audit_log(
        self,
        id_: str | list[str],
        resource_type: str,
        action: typing.Literal["create", "read", "update", "delete"],
        before: DM | None = None,
        after: DM | None = None,
        status: str = "ok",
    ):
        if action == "read" and not settings.audit_reads:
            audit_has_logged_var.set(True)
            return

        ids = [id_] if isinstance(id_, str) else list(id_)

        # An empty batch has nothing to record, but still counts as handled so
        # callers that produced no rows do not trip the audit guard.
        if not ids:
            audit_has_logged_var.set(True)
            return

        # Don't log system.
        if not self._token:
            return

        # Prevent circular.
        from app.services.audit import AuditEvent, AuditService

        user_id = await self.utils.subject_id
        role_id = await self.utils.subject_true_role
        service = AuditService(self.token)

        for target_id in ids:
            event = AuditEvent(
                user_id=user_id,
                role_id=role_id,
                target_type=resource_type,
                target_id=target_id,
                action=action,
                before=before,
                after=after,
                status=status,
            )
            await service.log(event)

        audit_has_logged_var.set(True)

    async def create(self, obj: DM) -> str | None:
        """
        Create a row from a data model.
        Returns the new row's ID if the table has one.
        """
        async with self.session() as session:
            db_obj = self.db_cls(**obj.model_dump(exclude_unset=True))
            session.add(db_obj)
            await session.commit()

            await self.audit_log(db_obj.id, self.db_cls.__name__, "create", None, obj)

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

            # Ensure commit succeeded.
            await self.audit_log(out_ids, self.db_cls.__name__, "create")

        if len(out_ids) > 0:
            return out_ids

        return []

    async def read(self, id: str) -> DM | None:
        stmt = select(self.db_cls).where(self.db_cls.id == id)
        async with self.session() as session:
            result = await session.scalar(stmt)
            if result:
                obj = self.dm_cls.model_validate(result)

                await self.audit_log(obj.id, self.db_cls.__name__, "read")
                return obj
            return None

    async def multi_read(self, ids: list[str]) -> list[DM | None]:
        stmt = select(self.db_cls).where(self.db_cls.id.in_(ids))
        async with self.session() as session:
            results = await session.scalars(stmt)
            outputs = {}
            for result in results:
                data = self.dm_cls.model_validate(result)
                outputs[data.id] = data

            await self.audit_log(list(outputs.keys()), self.db_cls.__name__, "read")
            return [outputs.get(id_, None) for id_ in ids]

    async def update(self, obj: DM | typing.Any) -> DM:
        stmt = select(self.db_cls).where(self.db_cls.id == obj.id)
        async with self.session() as session:
            result = await session.scalar(stmt)
            if not result:
                raise ValueError("Cannot update nonexistent row")

            before = self.dm_cls.model_validate(result)

            db_obj = self.db_cls(**obj.model_dump(exclude_unset=True))
            await session.merge(db_obj)
            await session.commit()

            await self.audit_log(result.id, self.db_cls.__name__, "update", before, obj)
            return obj

    async def delete(self, id: str) -> bool:
        stmt = select(self.db_cls).where(self.db_cls.id == id)
        async with self.session() as session:
            result = await session.scalar(stmt)
            if not result:
                raise ValueError("Cannot delete nonexistent row")

            before = self.dm_cls.model_validate(result)

            session.delete(result)
            await session.commit()

            await self.audit_log(result.id, self.db_cls.__name__, "delete", before)
            return True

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
            data = [self.dm_cls.model_validate(r) for r in results]

            await self.audit_log(
                [model.id for model in data], self.db_cls.__name__, "read"
            )

            return data
