"""Database connection and session management."""

from contextlib import asynccontextmanager
from typing import AsyncGenerator

import psycopg
from psycopg.rows import dict_row

from backend.core.config import settings


class Database:
    """PostgreSQL database connection manager."""
    
    def __init__(self, database_url: str = None):
        self.database_url = database_url or settings.database_url
        self._pool = None
    
    async def connect(self):
        """Create connection pool."""
        self._pool = await psycopg.AsyncConnectionPool(
            self.database_url,
            min_size=2,
            max_size=10,
            open=True,
        )
    
    async def close(self):
        """Close connection pool."""
        if self._pool:
            await self._pool.close()
    
    @asynccontextmanager
    async def get_connection(self) -> AsyncGenerator[psycopg.AsyncConnection, None]:
        """Get database connection from pool."""
        async with self._pool.connection() as conn:
            conn.row_factory = dict_row
            yield conn
    
    @asynccontextmanager
    async def get_cursor(self) -> AsyncGenerator[psycopg.AsyncCursor, None]:
        """Get database cursor."""
        async with self.get_connection() as conn:
            async with conn.cursor() as cur:
                yield cur


# Global database instance
db = Database()
