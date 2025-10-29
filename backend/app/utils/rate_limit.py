from __future__ import annotations

import time
from typing import Callable, Optional

from fastapi import Depends, HTTPException, Request, status

from .redis_client import get_redis


def rate_limit(limit: int = 60, window_seconds: int = 60, scope: Optional[str] = None):
    """
    Simple sliding-window rate limit dependency.
    Key format: rl:{scope}:{identifier}:{window_bucket}
    identifier: user id if available via request.state.user_id, else client ip
    """

    async def dependency(request: Request):
        try:
            r = await get_redis()
            identifier = request.client.host if request.client else "anonymous"
            # allow middleware/routers to set user_id
            user_id = getattr(request.state, "user_id", None)
            if user_id:
                identifier = str(user_id)
            s = scope or request.url.path
            now = int(time.time())
            bucket = now // window_seconds
            key = f"rl:{s}:{identifier}:{bucket}"
            current = await r.incr(key)
            # set expiry for the bucket key only once
            if current == 1:
                await r.expire(key, window_seconds)
            if current > limit:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Rate limit exceeded. Please try again later.",
                )
        except HTTPException:
            # Re-raise HTTP exceptions (like rate limit exceeded)
            raise
        except Exception:
            # Redis not available, skip rate limiting
            pass

    return dependency
