import logging
from email import policy
from email.parser import BytesParser
from email.utils import getaddresses

import dateutil
from app.config import settings
from app.db.repositories.email import EmailModel, EmailRepository
from app.shared.s3 import S3Core

logger = logging.getLogger(__name__)
EMAIL_DOMAIN = settings.email_domain
S3_BUCKET_NAME = settings.s3_bucket_name


async def email_ingest():
    s3 = S3Core.s3_client()

    uris = []

    paginator = s3.get_paginator("list_objects_v2")
    for page in paginator.paginate(Bucket=S3_BUCKET_NAME, Prefix="emails/"):
        for file in page.get("Contents", []):
            key = file["Key"]
            uris.append(key)

    existing_uris = await EmailRepository().get_existing_uris(uris)
    new_uris = [uri for uri in uris if uri not in existing_uris]

    email_objs = []
    for uri in new_uris:
        # Download email.
        response = s3.get_object(Bucket=S3_BUCKET_NAME, Key=uri)
        f = response["Body"]
        msg = BytesParser(policy=policy.default).parse(f)

        # Get content.
        content = ""
        body = msg.get_body(preferencelist=("plain", "html"))
        if body:
            content = body.get_content()

        # Craft email object. This parses the `to`, `from`, and `date` fields.
        recipients = [
            *[email for _, email in getaddresses([msg.get("To", "")])],
            *[email for _, email in getaddresses([msg.get("Cc", "")])],
        ]
        if f"communications@{EMAIL_DOMAIN}" in recipients:
            recipients.remove(f"communications@{EMAIL_DOMAIN}")

        email_obj = EmailModel(
            uri=uri,
            message_id=msg["Message-ID"],
            sent_by=getaddresses([msg["From"]])[0][1],
            sent_to=recipients,
            subject=msg["Subject"],
            content=content,
            sent_date=dateutil.parser.parse(msg["Date"]),
        )
        email_objs.append(email_obj)

    if len(email_objs) == 0:
        return

    await EmailRepository().multi_create(email_objs)
    logger.debug(f"Processed {len(email_objs)} emails")


if __name__ == "__main__":
    import asyncio

    asyncio.run(email_ingest())
