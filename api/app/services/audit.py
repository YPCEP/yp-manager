from datetime import date, datetime
from typing import Any

from app.db.repositories.activity import ActivityRepository
from app.db.repositories.assignment import AssignmentRepository
from app.db.repositories.audit import (
    AuditLogModel,
    AuditQueryModel,
    AuditRepository,
    LogUserLinkModel,
)
from app.db.repositories.base import DataModel
from app.db.repositories.chat import ChatRepository
from app.db.repositories.comment import CommentRepository
from app.db.repositories.group import GroupRepository
from app.db.repositories.registration import RegistrationRepository


class AuditEvent(AuditLogModel, LogUserLinkModel):
    """
    An event to record in the audit log.
    Combination of `AuditLogModel` and `LogUserLinkModel`.
    """

    before: DataModel | None = None
    after: DataModel | None = None


EVENT_TYPE_REPO_MAP = {
    "registration": RegistrationRepository,
    "comment": CommentRepository,
    "activity": ActivityRepository,
    "assignment": AssignmentRepository,
    "group": GroupRepository,
    "chat": ChatRepository,
}


class AuditService:
    """Records auditable events and manages their user links."""

    LOG_TYPE = "audit"

    def __init__(self, token: str | None = None):
        self.token = token
        self.repo = AuditRepository(token)

    async def _calculate_change(self, event: AuditEvent) -> dict[str, Any] | None:
        """
        Build a per-field diff between the before and after payloads.
        Returns `{field: {"old": ..., "new": ...}}` for every field
        whose value changed. Returns `None` when there is nothing to compare.
        """

        if not event.before and not event.after:
            return None

        before = event.before.model_dump() if event.before else dict()
        after = event.after.model_dump() if event.after else dict()

        change: dict[str, Any] = {}
        for key in before.keys() | after.keys():
            old_value = before.get(key)
            new_value = after.get(key)

            if isinstance(old_value, (datetime, date)):
                old_value = old_value.isoformat()
            if isinstance(new_value, (datetime, date)):
                new_value = new_value.isoformat()

            # Compare strings in case of JSON, etc.
            if str(old_value) != str(new_value):
                change[key] = {"old": old_value, "new": new_value}

        return change or None

    async def log(self, event: AuditEvent) -> str:
        """
        Persist an event and its user link in one transaction.

        The link is only written when the event carries a `user_id`;
        service-originated events keep their identity in `service_id`
        on the audit row instead.
        """
        log = AuditLogModel.model_validate(event.model_dump(), extra="ignore")
        log.change = await self._calculate_change(event)

        link = None
        if event.user_id is not None:
            link = LogUserLinkModel(
                log_type=self.LOG_TYPE,
                user_id=event.user_id,
            )

        return await self.repo.record(log, link)

    async def list_events(self, query: AuditQueryModel) -> list[AuditLogModel]:
        """List audit rows matching the given filters."""
        return await self.repo.list(query)

    async def get_links(self, log_id: str) -> list[LogUserLinkModel]:
        """Get the user links for an audit row."""
        return await self.repo.list_links(log_id, self.LOG_TYPE)

    async def pseudonymize_user(self, user_id: str) -> int:
        """
        De-identify a user's logs by deleting their links.

        The audit rows are preserved; only the association with the user
        is removed.
        """
        return await self.repo.pseudonymize_user(user_id)
