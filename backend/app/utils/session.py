from __future__ import annotations

from typing import Optional

from .redis_client import get_redis


LOGIN_ATTEMPT_PREFIX = "login:"
SESSION_PREFIX = "sess:"
BLACKLIST_PREFIX = "bl:jti:"


async def get_key(key: str) -> Optional[str]:
    r = await get_redis()
    return await r.get(key)


async def set_key(key: str, value: str, ttl_seconds: Optional[int] = None) -> None:
    r = await get_redis()
    if ttl_seconds:
        await r.setex(key, ttl_seconds, value)
    else:
        await r.set(key, value)


async def delete_key(key: str) -> None:
    r = await get_redis()
    await r.delete(key)


async def increment_login_attempts(identifier: str, ttl_seconds: int = 900) -> int:
    """Increment and return current count for login attempts for identifier (e.g., email or ip)."""
    try:
        r = await get_redis()
        key = f"{LOGIN_ATTEMPT_PREFIX}{identifier}"
        count = await r.incr(key)
        # ensure TTL is set
        if await r.ttl(key) == -1:
            await r.expire(key, ttl_seconds)
        return int(count)
    except Exception:
        # Redis not available, skip rate limiting
        return 0


async def reset_login_attempts(identifier: str) -> None:
    try:
        r = await get_redis()
        key = f"{LOGIN_ATTEMPT_PREFIX}{identifier}"
        await r.delete(key)
    except Exception:
        pass


async def get_login_attempts(identifier: str) -> int:
    try:
        r = await get_redis()
        key = f"{LOGIN_ATTEMPT_PREFIX}{identifier}"
        val = await r.get(key)
        return int(val) if val is not None else 0
    except Exception:
        return 0


# Session management helpers
async def save_session(jti: str, user_id: str, ttl_seconds: int) -> None:
    """Store a session keyed by JWT JTI with user id and TTL."""
    try:
        r = await get_redis()
        key = f"{SESSION_PREFIX}{jti}"
        await r.setex(key, ttl_seconds, user_id)
    except Exception:
        pass  # Redis not available, skip session storage


async def get_session_user(jti: str) -> Optional[str]:
    try:
        r = await get_redis()
        key = f"{SESSION_PREFIX}{jti}"
        return await r.get(key)
    except Exception:
        return None


async def delete_session(jti: str) -> None:
    try:
        r = await get_redis()
        key = f"{SESSION_PREFIX}{jti}"
        await r.delete(key)
    except Exception:
        pass


# JWT blacklist helpers
async def blacklist_jti(jti: str, ttl_seconds: int) -> None:
    try:
        r = await get_redis()
        key = f"{BLACKLIST_PREFIX}{jti}"
        await r.setex(key, ttl_seconds, "1")
    except Exception:
        pass


async def is_blacklisted(jti: str) -> bool:
    try:
        r = await get_redis()
        key = f"{BLACKLIST_PREFIX}{jti}"
        return await r.exists(key) == 1
    except Exception:
        return False
