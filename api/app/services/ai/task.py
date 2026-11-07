import json
from datetime import datetime
from typing import Literal

from app.db.repositories.email import EmailModel, EmailQueryModel, EmailRepository
from app.db.repositories.task import TaskModel, TaskQueryModel, TaskRepository
from app.services.ai.agents.task import (
    task_completion_checker_agent,
    task_inference_agent,
)
from app.services.ai.ai import AIService
from pydantic import BaseModel


class AITask(BaseModel):
    id: str
    name: str
    description: str
    resource_id: str
    resource_type: Literal["registration", "email"]
    resource_author: str | None = None
    resource_content: str | None = None
    action_type: str | None = None
    completed: bool
    created_date: datetime


async def _gather_emails() -> list[EmailModel]:
    email_repo = EmailRepository()

    emails = await email_repo.list(EmailQueryModel(is_indexed=False))

    return emails


class AITaskService(AIService):
    @staticmethod
    async def create_tasks():
        """
        Analyze resources and create tasks. This is usually run from the cron job.
        """
        emails = await _gather_emails()
        if not emails:
            return

        updated_tasks = []

        agent = await task_inference_agent()

        for email in emails:
            ipt = email.model_dump_json()
            task_set = (await agent.run([ipt])).output

            # Add new tasks to database, and track updated tasks.
            for task in task_set.created_tasks:
                await TaskRepository().create(
                    TaskModel(
                        resource_type="email",
                        resource_id=email.id,
                        name=task.title,
                        description=task.description,
                        action_type="email",
                        created_date=email.sent_date,
                        completed=False,
                    )
                )

            updated_tasks.extend(task_set.updated_tasks)

        # Mark all gathered emails as indexed.
        await EmailRepository().set_indexed([e.id for e in emails], True)

        if len(updated_tasks) == 0:
            return

        # See if any tasks were completed.

        agent = await task_completion_checker_agent()

        task_repo = TaskRepository()
        incomplete_tasks = await task_repo.list(TaskQueryModel(completed=False))

        ipt = {
            "updated_tasks": updated_tasks,
            "incomplete_tasks": [t.model_dump_json() for t in incomplete_tasks],
        }
        completed_ids = (await agent.run(json.dumps(ipt))).output

        await task_repo.set_completed(completed_ids, True)

    async def get_task(self, task_id: str) -> AITask | None:
        email_repo = EmailRepository(self.token)
        task_repo = TaskRepository()

        readable_ids = await email_repo.get_readable_ids()

        if not readable_ids:
            return None

        tasks = await task_repo.list(
            TaskQueryModel(id=task_id, resource_ids=readable_ids)
        )
        if len(tasks) == 0:
            return None

        task = tasks[0]
        task_dict = task.model_dump()
        task_data = AITask.model_validate(
            task_dict, from_attributes=True, extra="ignore"
        )
        if task.resource_type == "email":
            emails = await email_repo.list_readable()
            email_map = {e.id: e for e in emails}
            email = email_map.get(task.resource_id)
            task_data.resource_content = email.content
            task_data.resource_author = email.sent_by
        return task_data

    async def get_tasks(self) -> list[AITask]:
        email_repo = EmailRepository(self.token)
        task_repo = TaskRepository()

        readable_ids = await email_repo.get_readable_ids()

        if not readable_ids:
            return []

        tasks = await task_repo.list(TaskQueryModel(resource_ids=readable_ids))
        emails = await email_repo.list_readable()
        email_map = {e.id: e for e in emails}

        task_data = []
        for task in tasks:
            task_model = AITask.model_validate(
                task, from_attributes=True, extra="ignore"
            )
            if task.resource_type == "email":
                email = email_map.get(task.resource_id)
                task_model.resource_content = email.content
                task_model.resource_author = email.sent_by
            task_data.append(task_model)

        return task_data

    async def set_task_completion(self, task_id: str, completed: bool) -> None:
        email_repo = EmailRepository(self.token)
        task_repo = TaskRepository()

        readable_ids = await email_repo.get_readable_ids()

        if not readable_ids:
            return

        tasks = await task_repo.list(
            TaskQueryModel(id=task_id, resource_ids=readable_ids)
        )
        if not tasks:
            return

        await task_repo.set_completed([task_id], completed)
