import logging
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from pathlib import Path

import aiosmtplib
import jinja2
from app.config import Environment, settings

logger = logging.getLogger(__name__)

# One shared template environment, anchored at the template directory
# relative to this file, so template loading works regardless of the
# process working directory.
TEMPLATE_DIR = Path(__file__).resolve().parent.parent / "res" / "templates" / "email"
_jinja_env = jinja2.Environment(
    loader=jinja2.FileSystemLoader(TEMPLATE_DIR),
    autoescape=jinja2.select_autoescape(["html", "xml"]),
)


class EmailCore:
    """
    This class handles all email actions.
    """

    def get_template(self, template_name: str):
        """
        Get a jinja template by filename.
        :param template_name: Template filename (eg. new-comment.html).
        """
        return _jinja_env.get_template(template_name)

    async def send_message(
        self,
        recipient: str | list[str],
        subject: str,
        html: str,
        sender: str = "noreply",
        in_reply_to: str | None = None,
        allow_dev=False,
    ):
        """
        Sends an HTML email message to one or multiple recipients.

        :param recipient: Email address or list of email addresses to send the message to
        :param subject: Subject line of the email
        :param html: HTML content of the email body
        :param sender: Email sender name (without domain), defaults to "noreply"
        :param in_reply_to: In-Reply-To header, defaults to None
        :param allow_dev: Allow sending emails in dev, defaults to False
        :raises smtplib.SMTPException: If there is an error sending the email
        """
        domain = settings.email_domain
        if not sender.endswith(domain):
            sender += f"@{domain}"

        msg = MIMEMultipart()

        msg["From"] = sender
        msg["To"] = recipient if isinstance(recipient, str) else ", ".join(recipient)
        msg["Subject"] = subject
        if in_reply_to:
            msg["In-Reply-To"] = in_reply_to

        msg.attach(MIMEText(html, "html"))

        # Don't send emails in dev, unless explicitly allowed.
        if settings.environment != Environment.PRODUCTION and not allow_dev:
            # TODO: This logs the full message body, which includes
            # magic-link tokens and other personal data. Keep non-production
            # logs local and never ship them to shared logging before
            # changing this.
            logger.debug("Email not sent in dev: %s", msg.as_string())
            return

        if allow_dev and settings.environment != Environment.PRODUCTION:
            logger.debug("Email sent in dev with override.")

        # Send the email. A connection is opened per send, so the
        # caller never manages an SMTP session.
        await aiosmtplib.send(
            msg,
            hostname=settings.email_host,
            port=settings.email_port,
            start_tls=True,
            username=settings.email_user,
            password=settings.email_password,
        )

    async def send_message_pretty(
        self,
        recipient: str | list[str],
        subject: str,
        html: str,
        sender: str = "noreply",
        in_reply_to: str | None = None,
        allow_dev=False,
        show_unsubscribe=False,
    ):
        """
        Sends an HTML email message to one or multiple recipients with the default email template.

        :param recipient: Email address or list of email addresses to send the message to
        :param subject: Subject line of the email
        :param html: HTML content of the email body
        :param sender: Email sender name (without domain), defaults to "noreply"
        :param in_reply_to: In-Reply-To header, defaults to None
        :param allow_dev: Allow sending emails in dev, defaults to False
        :param show_unsubscribe: Show an unsubscribe button in the footer. Otherwise, it states that it's transactional.
        :raises smtplib.SMTPException: If there is an error sending the email
        """

        if show_unsubscribe:
            footer = f"""
<p>
    This email was sent automatically from <a href="{settings.url_root}">YP Manager</a>, since you lead {{ group_name }}.
</p>
<p>
    We hope these emails help you stay alert in your responsibilities, but you can always
    click <a href="{settings.url_root}/preferences"> here</a> to unsubscribe.
</p>
"""
        else:
            footer = f"""
<p>
    This email was sent by <a href="mailto:{sender}">{sender}</a> through <a href="{settings.url_root}">YP Manager</a>
</p>
<p>
    Since this email is transactional, it cannot be unsubscribed from.
    If you believe you have received this email in error, please inform the sender or
    <a href="{settings.contact_url}">contact a program leader</a>
</p>
"""

        # Format template

        template = self.get_template("pretty-email.html")
        template_data = {
            "subject": subject,
            "message": html,
            "footer": footer,
        }
        content = template.render(template_data)

        # Actually send
        await self.send_message(
            recipient=recipient,
            subject=subject,
            html=content,
            sender=sender,
            in_reply_to=in_reply_to,
            allow_dev=allow_dev,
        )
