import html
import logging

from app.db.repositories.registration_reminder import (
    RegistrationReminderRepository,
)
from app.shared.email import EmailCore

logger = logging.getLogger(__name__)


async def pending_registration_reminder():
    repo = RegistrationReminderRepository()
    email = EmailCore()
    registrations = await repo.list_pending_reminders()

    for reg in registrations:
        reg_id = reg.registration_id
        logger.debug(f"Sending reminder for registration {reg_id}")

        recipients = reg.recipients
        if not recipients:
            continue

        # Format the email template
        subject = f"{reg.first_name} {reg.last_name} is still waiting for review in {reg.group_name}!"

        template = email.get_template("new-registration-reminder.html")
        template_data = {
            "role": reg.role_name,
            "group_name": reg.group_name,
            "registration_id": reg_id,
            "first_name": reg.first_name,
            "last_name": reg.last_name,
            "age": reg.age_days,
            # Sanitize data
            "data": {
                html.escape(str(k)): html.escape(str(v)) for k, v in reg.data.items()
            },
        }
        content = template.render(template_data)

        # Actually send the email
        await EmailCore().send_message(recipients, subject, content)

        # Bump back the reminder date.
        await repo.bump_reminder_date(reg_id)
