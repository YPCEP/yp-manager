import logging
import mimetypes

import botocore
from app.config import settings
from app.config_logging import setup_logging
from app.db.repositories.file import FileQueryModel, FileRepository
from app.services.ai.prompts import get_prompt
from app.shared.ai import get_ai_core
from app.shared.s3 import S3Core
from botocore import exceptions
from pydantic_ai import Agent, BinaryContent

setup_logging()

logger = logging.getLogger(__name__)
S3_BUCKET_NAME = settings.s3_bucket_name


async def file_contents():
    """
    Read the text contents of uploaded documents into the file table.

    Documents are read with the configured AI model. This is a no-op for
    non-PDF files and for providers that cannot read documents.
    """
    s3 = S3Core.s3_client()

    agent = Agent(
        model=get_ai_core().model,
        system_prompt=await get_prompt("document-read"),
    )

    files = await FileRepository().list_system(
        FileQueryModel(only_without_contents=True)
    )

    processed_count = 0
    for file in files:
        mime = mimetypes.guess_type(file.uri)[0]
        if mime != "application/pdf":
            continue

        key = file.s3_key
        if not key:
            logger.debug(f"Skipping contents of file {file.id}, as no s3 key exists.")
            continue

        try:
            response = s3.get_object(Bucket=S3_BUCKET_NAME, Key=key)
            doc_bytes = response["Body"].read()
        except (
            botocore.exceptions.ClientError,
            botocore.exceptions.BotoCoreError,
        ) as e:
            logger.debug(f"Failed to download file {file.id}: {e}.")
            continue

        try:
            result = await agent.run([BinaryContent(data=doc_bytes, media_type=mime)])
            contents = result.output
        except Exception as e:
            # May happen if no model is configured or the provider cannot read documents.
            logger.debug(f"Failed to read contents of file {file.id}: {e}.")
            continue

        file.contents = contents
        await FileRepository().update(file)

        logger.debug(f"Read contents of doc {key} ({file.id}).")
        processed_count += 1

    if processed_count == 0:
        return

    logger.debug(f"Read contents of {processed_count} documents.")


if __name__ == "__main__":
    import asyncio

    asyncio.run(file_contents())
