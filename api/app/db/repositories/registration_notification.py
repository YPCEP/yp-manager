import logging
from collections import defaultdict
from datetime import UTC, datetime

from app.db.models import (
    Group,
    GroupMemberLink,
    Preferences,
    Registration,
    Role,
    User,
)
from app.shared.db import DBCore
from pydantic import BaseModel
from sqlalchemy import null, or_, select

logger = logging.getLogger(__name__)


class RegistrationNotificationModel(BaseModel):
    registration_id: str
    role_name: str
    group_name: str
    first_name: str
    last_name: str
    data: dict
    recipients: list[str]


class RegistrationNotificationRepository(DBCore):
    """
    Repository for new registration alert scheduling.

    These calls run at system level from the cron worker and do not
    require authorization.
    """

    async def list_unnotified(self) -> list[RegistrationNotificationModel]:
        """
        List pending registrations that have not had a new registration
        alert sent, with the emails of the leaders who should be notified.
        """
        reg_stmt = (
            select(
                Registration.id,
                Registration.data,
                Role.name.label("role_name"),
            )
            .join(Role, Role.id == Registration.role_id)
            .where(Registration.status == "pending")
            .where(Registration.notification_date.is_(None))
        )

        async with self.session() as session:
            registrations = (await session.execute(reg_stmt)).all()
            registration_ids = [row.id for row in registrations]

            # Load group memberships for the unnotified registrations.
            group_stmt = (
                select(GroupMemberLink.member_id, Group.id, Group.name)
                .join(Group, Group.id == GroupMemberLink.group_id)
                .where(GroupMemberLink.member_id.in_(registration_ids))
            )
            group_rows = (await session.execute(group_stmt)).all()
            groups_by_registration = defaultdict(list)
            for member_id, group_id, group_name in group_rows:
                groups_by_registration[member_id].append((group_id, group_name))

            leaders_stmt = (
                select(User.email, Group.id)
                .join(
                    Group,
                    or_(
                        # Either leads the group, or join all groups if the feature flag is set.
                        Group.leaders.any(Registration.id == User.registration_id),
                        User.registration.has(
                            Registration.role.has(Role.features.any("allgroups"))
                        ),
                    ),
                )
                .where(
                    Group.members.any(Registration.id.in_(registration_ids)),
                )
                # Check email preferences. If unset, default to opt-in.
                .join(Preferences, Preferences.user_id == User.id, isouter=True)
                .where(
                    or_(
                        Preferences.email_types == null(),
                        Preferences.email_types.any("new_registration"),
                    )
                )
            )
            leaders = (await session.execute(leaders_stmt)).fetchall()

            # Gather group->email mapping.
            group_emails = defaultdict(list)
            for email, group in leaders:
                group_emails[group].append(email)

            output = []

            for registration in registrations:
                groups = groups_by_registration[registration.id]

                # Group name is first group.
                # For new registrations, there should always be one, but check just in case.
                group_name = groups[0][1] if groups else "Unknown"

                # For each group, get the leader emails.
                recipients = set()
                for group_id, _ in groups:
                    recipients.update(group_emails.get(group_id, []))
                recipients = list(recipients)

                reg_data = registration.data
                first_name = reg_data.get("First Name", "(No First Name)")
                last_name = reg_data.get("Last Name", "(No Last Name)")

                model = RegistrationNotificationModel(
                    registration_id=registration.id,
                    role_name=registration.role_name,
                    group_name=group_name,
                    first_name=first_name,
                    last_name=last_name,
                    data=reg_data,
                    recipients=recipients,
                )
                output.append(model)

            return output

    async def mark_notified(self, id: str):
        """
        Record that the new registration alert has been sent.
        """
        stmt = select(Registration).where(Registration.id == id)
        async with self.session() as session:
            registration = await session.scalar(stmt)
            if registration:
                registration.notification_date = datetime.now(UTC)
                await session.commit()
