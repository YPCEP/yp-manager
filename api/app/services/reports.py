from collections import defaultdict
from datetime import timedelta
from typing import Any, Dict, List

from app.db.data_utils import DataUtils
from app.db.repositories.activity import ActivityQueryModel, ActivityRepository
from app.db.repositories.assignment import AssignmentQueryModel, AssignmentRepository
from app.db.repositories.base import no_audit
from app.db.repositories.comment import CommentQueryModel, CommentRepository
from app.db.repositories.group import GroupRepository
from app.db.repositories.registration import (
    RegistrationQueryModel,
    RegistrationRepository,
)


class ReportService(DataUtils):
    def __init__(self, token: str):
        super().__init__(token)
        self.registration_repo = RegistrationRepository(token)
        self.activity_repo = ActivityRepository(token)
        self.comment_repo = CommentRepository(token)
        self.assignment_repo = AssignmentRepository(token)
        self.group_repo = GroupRepository(token)

    async def _get_registrations_with_groups(self):
        registrations = await self.registration_repo.list(
            RegistrationQueryModel(limit=0)
        )
        if not registrations:
            return [], {}

        registration_ids = [r.id for r in registrations]
        groups_by_reg = await self.group_repo.list_by_registrations(registration_ids)

        group_map = {}
        for idx, reg in enumerate(registrations):
            groups = groups_by_reg[idx]
            group_name = groups[0].name if groups else "Unknown"
            group_map[reg.id] = group_name

        return registrations, group_map

    @no_audit
    async def get_contacted_status(self) -> List[Dict[str, Any]]:
        # Raises UnauthorizedError when no valid token is supplied.
        await self.subject_id

        registrations, group_map = await self._get_registrations_with_groups()

        result = defaultdict(lambda: {"contacted": [], "nonContacted": []})

        for reg in registrations:
            group_name = group_map.get(reg.id, "Unknown")
            is_contacted = reg.data.get("__Contacted") is True

            person_data = {
                "id": reg.id,
                "firstName": reg.data.get("First Name", ""),
                "lastName": reg.data.get("Last Name", ""),
            }

            if is_contacted:
                result[group_name]["contacted"].append(person_data)
            else:
                result[group_name]["nonContacted"].append(person_data)

        # Convert back to regular dict for JSON serialization.
        formatted_result = []
        for group_name, data in result.items():
            formatted_result.append(
                {
                    "groupName": group_name,
                    "contacted": data["contacted"],
                    "nonContacted": data["nonContacted"],
                }
            )

        return formatted_result

    @no_audit
    async def get_general_status(self) -> List[Dict[str, Any]]:
        # Raises UnauthorizedError when no valid token is supplied.
        await self.subject_id

        registrations, group_map = await self._get_registrations_with_groups()
        result = defaultdict(lambda: defaultdict(int))

        for reg in registrations:
            group_name = group_map.get(reg.id, "Unknown")
            status = reg.status or "unknown"
            result[group_name][status] += 1

        formatted_result = []
        for group_name, statuses in result.items():
            formatted_result.append(
                {
                    "groupName": group_name,
                    "statuses": [{"name": k, "value": v} for k, v in statuses.items()],
                }
            )

        return formatted_result

    @no_audit
    async def get_activity_timeline(self) -> List[Dict[str, Any]]:
        # Raises UnauthorizedError when no valid token is supplied.
        await self.subject_id

        registrations, group_map = await self._get_registrations_with_groups()

        # Dictionary of date_string -> group_name -> count.
        timeline = defaultdict(lambda: defaultdict(int))

        def add_to_timeline(date_obj, _group_name):
            if date_obj:
                # Group by start of the week (Monday).
                start_of_week = date_obj - timedelta(days=date_obj.weekday())
                _date_str = start_of_week.strftime("%Y-%m-%d")
                timeline[_date_str][_group_name] += 1

        for reg in registrations:
            group_name = group_map.get(reg.id, "Unknown")
            add_to_timeline(reg.created_date, group_name)

        # TODO: This loads every readable activity, comment, and assignment
        # (with all of its related registrations eagerly loaded) into memory to
        # build a per-week count. Replace these with grouped COUNT queries so
        # the report stays cheap as the dataset grows.
        activities = await self.activity_repo.list(ActivityQueryModel(limit=0))
        for activity in activities:
            group_name = group_map.get(activity.assigned_to_id, "Unknown")
            add_to_timeline(activity.activity_date, group_name)

        comments = await self.comment_repo.list(CommentQueryModel(limit=0))
        for comment in comments:
            group_name = group_map.get(comment.registration_id, "Unknown")
            add_to_timeline(comment.date, group_name)

        assignments = await self.assignment_repo.list(AssignmentQueryModel(limit=0))
        for assignment in assignments:
            group_name = group_map.get(assignment.child_id, "Unknown")
            add_to_timeline(assignment.created_date, group_name)

        formatted_timeline = []
        for date_str, groups in timeline.items():
            for group_name, count in groups.items():
                formatted_timeline.append(
                    {"date": date_str, "groupName": group_name, "activityCount": count}
                )

        formatted_timeline.sort(key=lambda x: x["date"])
        return formatted_timeline
