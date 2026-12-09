import html
import logging

from app.db.repositories.registration_notification import (
    RegistrationNotificationRepository,
)
from app.shared.email import EmailCore

logger = logging.getLogger(__name__)


async def new_registration_alert():
    """
    Notify leaders about registrations that have not been alerted yet.

    Registrations are created directly in the database by the external
    registration app, so this cron replaces the alert that the removed
    registration endpoint used to send.
    """
    repo = RegistrationNotificationRepository()
    email = EmailCore()
    registrations = await repo.list_unnotified()

    for reg in registrations:
        reg_id = reg.registration_id
        logger.debug(f"Sending new registration alert for registration {reg_id}")

        recipients = reg.recipients
        if recipients:
            subject = (
                f"New {reg.role_name} registration in {reg.group_name}: "
                f"{reg.first_name} {reg.last_name}"
            )

            template = email.get_template("new-registration.html")
            template_data = {
                "role": reg.role_name,
                "group_name": reg.group_name,
                "registration_id": reg_id,
                "first_name": reg.first_name,
                "last_name": reg.last_name,
                # Sanitize data
                "data": {
                    html.escape(str(k)): html.escape(str(v))
                    for k, v in reg.data.items()
                },
            }
            content = template.render(template_data)

            await email.send_message(recipients, subject, content)

        # Mark the alert as sent even when there are no recipients, so a
        # registration with no leaders is not retried forever.
        await repo.mark_notified(reg_id)
