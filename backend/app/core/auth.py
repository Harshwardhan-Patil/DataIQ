from fastapi import Depends, HTTPException, status, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from typing import Optional
from bson import ObjectId

from .security import verify_token, decode_token
from ..models.user import User
from ..utils.session import is_blacklisted, get_session_user

security = HTTPBearer()


async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials = Depends(security)
) -> User:
    """Get current authenticated user"""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    token = credentials.credentials
    payload = decode_token(token)
    if not payload:
        raise credentials_exception
    
    # blacklist check (skip if Redis unavailable)
    jti = payload.get("jti")
    if jti and await is_blacklisted(jti):
        raise credentials_exception
    
    # session check (optional - only if Redis is available)
    user_id = None
    if jti:
        sess_user = await get_session_user(jti)
        if sess_user:
            user_id = sess_user
    
    # fallback to subject from token if no session found
    if not user_id:
        user_id = payload.get("sub")
        if not user_id:
            raise credentials_exception

    try:
        # Convert string ID to ObjectId before querying
        if isinstance(user_id, str):
            user_id = ObjectId(user_id)
        
        user = await User.get(user_id)
    except Exception as e:
        print(f"❌ Error fetching user: {e}")
        raise credentials_exception
    
    if user is None:
        print(f"❌ User not found: {user_id}")
        raise credentials_exception
    
    if not user.is_active:
        print(f"⚠️  Inactive user: {user.email}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Inactive user"
        )
    
    # make user id available for rate limiting
    try:
        request.state.user_id = str(user.id)
    except Exception:
        pass
    
    print(f"✅ User authenticated: {user.email}")
    return user


async def get_current_active_superuser(
    current_user: User = Depends(get_current_user),
) -> User:
    """Get current authenticated superuser"""
    if not current_user.is_superuser:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The user doesn't have enough privileges"
        )
    return current_user


async def get_optional_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(HTTPBearer(auto_error=False))
) -> Optional[User]:
    """Get current user if authenticated, None otherwise"""
    if not credentials:
        return None
    
    try:
        token = credentials.credentials
        payload = decode_token(token)
        if not payload:
            return None
        
        user_id = payload.get("sub")
        if not user_id:
            return None
        
        # Convert string ID to ObjectId
        if isinstance(user_id, str):
            user_id = ObjectId(user_id)
        
        user = await User.get(user_id)
        return user if user and user.is_active else None
    except Exception:
        return None