import asyncio
import os
import sys

from app.config_logging import setup_logging
from apscheduler.schedulers.asyncio import AsyncIOScheduler

setup_logging()

# Add parent dir to PATH
current_dir = os.path.dirname(os.path.abspath(__file__))
parent_dir = os.path.join(current_dir, "..")
sys.path.insert(0, parent_dir)

import logging

import app.cron as cron
from apscheduler.triggers.interval import IntervalTrigger

logger = logging.getLogger(__name__)


async def main():
    logger.debug("Starting cron worker process...")

    scheduler = AsyncIOScheduler()

    # Jobs are configured with max_instances=1, so a slow run never
    # overlaps with the next tick, and coalesce=True, so missed ticks
    # collapse into a single catch-up run.
    job_defaults = {
        "max_instances": 1,
        "coalesce": True,
        "misfire_grace_time": 60,
    }

    scheduler.add_job(
        cron.pending_registration_reminder,
        trigger=IntervalTrigger(minutes=1),
        id="reminder_email",
        name="Reminder Email Job",
        **job_defaults,
    )

    scheduler.add_job(
        cron.new_registration_alert,
        trigger=IntervalTrigger(minutes=1),
        id="new_registration_alert",
        name="New Registration Alert Job",
        **job_defaults,
    )

    scheduler.add_job(
        cron.email_ingest,
        trigger=IntervalTrigger(seconds=30),
        id="email_ingest",
        name="Email Ingest Job",
        **job_defaults,
    )

    scheduler.add_job(
        cron.task_creator,
        trigger=IntervalTrigger(minutes=2),
        id="task_creator",
        name="Task creator Job",
        **job_defaults,
    )

    scheduler.add_job(
        cron.purge_files,
        trigger=IntervalTrigger(hours=1),
        id="file_purge",
        name="File Purge Job",
        **job_defaults,
    )

    scheduler.add_job(
        cron.file_embed,
        trigger=IntervalTrigger(minutes=1),
        id="file_embed",
        name="File Embedder Job",
        **job_defaults,
    )

    scheduler.add_job(
        cron.file_contents,
        trigger=IntervalTrigger(minutes=1),
        id="file_contents",
        name="File Contents Job",
        **job_defaults,
    )

    scheduler.add_job(
        cron.oauth_cleanup,
        trigger=IntervalTrigger(hours=1),
        id="oauth_cleanup",
        name="MCP OAuth Cleanup Job",
        **job_defaults,
    )

    scheduler.start()

    logger.debug("Cron running.")

    try:
        await asyncio.Event().wait()
    except (KeyboardInterrupt, SystemExit):
        logger.debug("Cron stopping...")
        scheduler.shutdown()

    logger.debug("Cron shutdown.")


if __name__ == "__main__":
    logger.debug("Cron worker entry.")
    asyncio.run(main())
