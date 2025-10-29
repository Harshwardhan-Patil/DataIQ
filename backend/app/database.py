from __future__ import annotations

from beanie import init_beanie
from motor.motor_asyncio import AsyncIOMotorClient
from typing import Optional

from .core.config import settings


class Database:
    client: Optional[AsyncIOMotorClient] = None
    
    @classmethod
    async def connect_to_mongo(cls):
        """Create database connection"""
        cls.client = AsyncIOMotorClient(settings.MONGODB_URL)
        
        # Initialize beanie with the database and document models
        from .models.user import User
        from .models.project import Project
        from .models.dataset import Dataset
        
        await init_beanie(
            database=cls.client[settings.MONGODB_DB_NAME],
            document_models=[User, Project, Dataset]
        )
    
    @classmethod
    async def close_mongo_connection(cls):
        """Close database connection"""
        if cls.client:
            cls.client.close()


# Database instance
database = Database()
