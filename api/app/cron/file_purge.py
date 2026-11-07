import logging

from app.db.repositories.file import FileRepository

logger = logging.getLogger(__name__)


async def purge_files():
    """
    Delete files whose scheduled deletion date has passed.

    The scheduled deletion date is set when a file is soft-deleted.
    Nothing sets it yet, so this job is a no-op until that feature is
    wired up, but it completes the deletion story.
    """
    purged = await FileRepository().purge_expired_files()
    if purged:
        logger.debug("Purged %s expired files.", purged)
