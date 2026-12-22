import logging

from app.db.repositories.oauth import OAuthRepository

logger = logging.getLogger(__name__)


async def oauth_cleanup():
    """Delete expired MCP OAuth authorization codes and refresh tokens."""
    await OAuthRepository().purge_expired()
    logger.debug("Purged expired MCP OAuth rows.")
