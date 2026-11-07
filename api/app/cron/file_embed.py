import logging
import mimetypes

import botocore
from app.config import settings
from app.config_logging import setup_logging
from app.db.repositories.file import FileQueryModel, FileRepository
from app.shared.ai import AICore
from app.shared.s3 import S3Core

setup_logging()

logger = logging.getLogger(__name__)
S3_BUCKET_NAME = settings.s3_bucket_name


async def file_embed():
    s3 = S3Core.s3_client()

    files = await FileRepository().list_system(
        FileQueryModel(only_without_embeddings=True)
    )

    embedded_count = 0
    for file in files:
        mime = mimetypes.guess_type(file.uri)[0]
        if mime != "application/pdf":
            continue

        key = file.s3_key
        if not key:
            logger.debug(f"Skipping embed of file {file.id}, as no s3 key exists.")
            continue

        try:
            response = s3.get_object(Bucket=S3_BUCKET_NAME, Key=key)
            doc_bytes = response["Body"].read()
        except botocore.exceptions.ClientError as e:
            logger.debug(f"Failed to download file {file.id}: {e}.")
            continue

        try:
            embeddings = await AICore().create_embedding(doc_bytes=doc_bytes)
        except RuntimeError:
            # May happen if using OpenAI instead of Gemini.
            logger.debug(f"Failed to embed file {file.id}.")
            continue

        file.embeddings = embeddings
        new = await FileRepository().update(file)

        logger.debug(f"Embedded doc {key} ({file.id}).")
        embedded_count += 1

    if embedded_count == 0:
        return

    logger.debug(f"Embedded {embedded_count} documents.")


if __name__ == "__main__":
    import asyncio

    asyncio.run(file_embed())
