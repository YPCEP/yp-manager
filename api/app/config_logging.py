import logging

from app.config import Environment, settings


def setup_logging():
    """
    Configure root logging for all entrypoints.
    """
    level = (
        logging.DEBUG
        if settings.environment == Environment.DEVELOPMENT
        else logging.INFO
    )
    logging.basicConfig(
        level=level,
        format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    )

    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)
    logging.getLogger("botocore").setLevel(logging.WARNING)
