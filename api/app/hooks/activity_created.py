from app.shared.db import DBCore
from app.shared.email import EmailCore


class ActivityCreatedHook(EmailCore):
    """
    Hook to announce a new activity.

    Captures the creation for analytics and emails the assigned user,
    honoring their email preferences. This runs at system level and
    requires no authorization.
    """

    async def evaluate(self, activity_id: str):
        """
        Capture the creation for analytics and notify the assigned user.
        """

        # Local import to prevent circular dependency.
        from app.db.models import Activity, Registration, User
        from app.shared.analytics import posthog_client
        from sqlalchemy import select
        from sqlalchemy.orm import selectinload

        async with DBCore.session() as session:
            stmt = (
                select(Activity)
                .options(selectinload(Activity.activity_type))
                .where(Activity.id == activity_id)
            )
            db_activity = await session.scalar(stmt)
            if not db_activity:
                return

            posthog_client.capture(
                distinct_id=db_activity.assigned_by_id,
                event="activity_completed",
                properties={
                    "id": db_activity.id,
                    "type": "parent",
                    "parent": db_activity.assigned_by_id,
                    "child": db_activity.assigned_to_id,
                },
                timestamp=db_activity.created_date,
            )

            posthog_client.capture(
                distinct_id=db_activity.assigned_to_id,
                event="activity_completed",
                properties={
                    "id": db_activity.id,
                    "type": "child",
                    "parent": db_activity.assigned_by_id,
                    "child": db_activity.assigned_to_id,
                },
                timestamp=db_activity.created_date,
            )

            # Determine the assigner's name, either from a write-in or from the database.
            assigner_full_name = "(Unknown)"
            if db_activity.assigned_by_name:
                assigner_full_name = db_activity.assigned_by_name
            elif db_activity.assigned_by_id:
                stmt = select(Registration).where(
                    Registration.id == db_activity.assigned_by_id
                )
                assigned_by = await session.scalar(stmt)
                if assigned_by:
                    assigner_full_name = (
                        f'{assigned_by.data.get("First Name")} '
                        f'{assigned_by.data.get("Last Name")}'
                    )

            # Notify the assigned user, if they have an account and an email.
            stmt = (
                select(User)
                .options(selectinload(User.preferences))
                .where(User.registration_id == db_activity.assigned_to_id)
            )
            assigned_to_user = await session.scalar(stmt)
            if not assigned_to_user or not assigned_to_user.email:
                return

            # Check email preferences. If unset, default to opted-in.
            preferences = assigned_to_user.preferences
            if preferences and "new_activity" not in preferences.email_types:
                return

            template = self.get_template("new-activity.html")
            template_data = {
                "assigner_name": assigner_full_name,
                "activity_name": db_activity.activity_type.name,
                "notes": db_activity.notes or "(No notes)",
            }
            subject = f"{assigner_full_name} just assigned you a new activity."
            content = template.render(template_data)
            await self.send_message(assigned_to_user.email, subject, content)
