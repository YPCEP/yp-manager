import logging

from app.config import settings
from sqlalchemy import NullPool
from sqlalchemy.engine.url import URL
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

logger = logging.getLogger(__name__)

full_url = URL.create(
    drivername="postgresql+asyncpg",
    username=settings.db_user,
    password=settings.db_password,
    host=settings.db_host,
    port=settings.db_port,
    database=settings.db_name,
)

full_url_sync = URL.create(
    drivername="postgresql+psycopg2",
    username=settings.db_user,
    password=settings.db_password,
    host=settings.db_host,
    port=settings.db_port,
    database=settings.db_name,
)

if settings.is_testing:
    # Pytest has weird async problems
    logger.debug("Pytest is running. Database pooling is disabled.")
    engine = create_async_engine(full_url, poolclass=NullPool)
else:
    engine = create_async_engine(
        full_url,
        pool_size=settings.db_pool_size,
        pool_pre_ping=True,
        # Managed databases can terminate idle connections; recycle them
        # regularly so stale connections are not handed out.
        pool_recycle=1800,
    )


class SessionWrapper:
    def __init__(self):
        self.session = async_sessionmaker(engine, expire_on_commit=False)()

    async def __aenter__(self):
        return self.session

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        if exc_type:
            await self.session.rollback()
        await self.session.close()


class DBCore:
    @staticmethod
    def session() -> SessionWrapper:
        """
        Helper to get a sqlalchemy session
        """
        return SessionWrapper()
