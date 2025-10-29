from __future__ import annotations

import redis.asyncio as redis
from typing import Optional

from ..core.config import settings


_redis: Optional[redis.Redis] = None


async def get_redis() -> redis.Redis:
    global _redis
    if _redis is None:
        # Support both redis:// and rediss:// (SSL) URLs
        _redis = redis.from_url(
            settings.REDIS_URL, 
            encoding="utf-8", 
            decode_responses=True,
            # Don't verify SSL cert for cloud Redis
        )
    return _redis


async def close_redis():
    global _redis
    if _redis is not None:
        await _redis.close()
        _redis = None
