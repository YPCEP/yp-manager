import datetime
import typing

from app.db.models.task import Task
from app.db.repositories.base import DataModel, GenericRepository, QueryModel
from sqlalchemy import select, update


class TaskModel(DataModel):
    resource_id: str
    resource_type: str
    name: str
    description: str
    action_type: str
    completed: bool
    created_date: datetime.datetime


class TaskQueryModel(QueryModel):
    id: str | None = None
    resource_type: str | None = None
    resource_ids: list[str] | str | None = None
    exclude_resource_ids: list[str] | str | None = None
    completed: bool | None = None


class TaskRepository(GenericRepository[TaskModel, TaskQueryModel, Task]):
    async def list(self, query: TaskQueryModel) -> list[TaskModel]:
        stmt = select(Task).offset(query.start).order_by(Task.created_date.desc())

        if query.id:
            stmt = stmt.where(Task.id == query.id)

        if query.resource_type:
            stmt = stmt.where(Task.resource_type == query.resource_type)

        if query.resource_ids is not None:
            if isinstance(query.resource_ids, str):
                query.resource_ids = [query.resource_ids]

            stmt = stmt.where(Task.resource_id.in_(query.resource_ids))

        if query.exclude_resource_ids is not None:
            if isinstance(query.exclude_resource_ids, str):
                query.exclude_resource_ids = [query.exclude_resource_ids]

            stmt = stmt.where(~Task.resource_id.in_(query.exclude_resource_ids))

        if query.completed is not None:
            stmt = stmt.where(Task.completed == query.completed)

        if query.limit > 0:
            stmt = stmt.limit(query.limit)

        async with self.session() as session:
            tasks = await session.scalars(stmt)
            models = [TaskModel.model_validate(e) for e in tasks]
            await self.audit_log([model.id for model in models], "task", "read")
            return models

    async def set_completed(self, ids: typing.List[str], completed: bool):
        """
        Set task completion status from a list of task IDs.
        """
        async with self.session() as session:
            stmt = update(Task).where(Task.id.in_(ids)).values(completed=completed)
            await session.execute(stmt)
            await session.commit()

        await self.audit_log(ids, "task", "update")
