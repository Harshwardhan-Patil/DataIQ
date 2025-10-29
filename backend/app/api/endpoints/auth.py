from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordRequestForm

from ...core.auth import get_current_user
from ...core.security import create_access_token, verify_password, get_password_hash, decode_token
from ...models.user import User
from ...schemas.auth import Token, UserLogin, UserRegister, UserResponse, UserUpdate, PasswordChange
from ...utils.session import (
    increment_login_attempts,
    reset_login_attempts,
    get_login_attempts,
    save_session,
    blacklist_jti,
    delete_session,
)
from ...utils.rate_limit import rate_limit

router = APIRouter()


@router.post("/login", response_model=Token)
async def login_for_access_token(
    form_data: OAuth2PasswordRequestForm = Depends(),
    _rl: None = Depends(rate_limit(limit=30, window_seconds=60, scope="auth_login")),
):
    """Login endpoint using OAuth2 password flow"""
    # Basic throttling based on recent failed attempts
    attempts = await get_login_attempts(form_data.username)
    if attempts >= 5:
        raise HTTPException(status_code=429, detail="Too many failed login attempts. Please try again later.")
    user = await User.find_one(User.email == form_data.username)
    if not user or not verify_password(form_data.password, user.hashed_password):
        await increment_login_attempts(form_data.username)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Inactive user"
        )
    
    # Successful login: reset attempts and update tracking
    await reset_login_attempts(form_data.username)
    user.last_login = datetime.utcnow()
    user.login_count += 1
    await user.save()
    
    access_token = create_access_token(subject=str(user.id))
    # Save session keyed by JTI so we can invalidate later
    payload = decode_token(access_token)
    if payload and payload.get("jti"):
        await save_session(payload["jti"], str(user.id), ttl_seconds=60 * 60 * 24 * 8)
    return {"access_token": access_token, "token_type": "bearer"}


@router.post("/login/json", response_model=Token)
async def login_json(
    user_credentials: UserLogin,
    _rl: None = Depends(rate_limit(limit=30, window_seconds=60, scope="auth_login_json")),
):
    """Login endpoint using JSON payload"""
    print(f"🔍 Login attempt for: {user_credentials.email}")
    attempts = await get_login_attempts(user_credentials.email)
    if attempts >= 5:
        raise HTTPException(status_code=429, detail="Too many failed login attempts. Please try again later.")
    
    user = await User.find_one(User.email == user_credentials.email)
    print(f"👤 User found: {user is not None}")
    if not user or not verify_password(user_credentials.password, user.hashed_password):
        await increment_login_attempts(user_credentials.email)
        print(f"❌ Login failed for: {user_credentials.email}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )
    
    if not user.is_active:
        print(f"⚠️  Inactive user: {user_credentials.email}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Inactive user"
        )
    
    # Update login tracking
    user.last_login = datetime.utcnow()
    user.login_count += 1
    await user.save()
    
    access_token = create_access_token(subject=str(user.id))
    print(f"✅ Login successful for: {user_credentials.email}")
    print(f"🔑 Token created for user ID: {user.id}")
    
    return {"access_token": access_token, "token_type": "bearer"}


@router.post("/register", response_model=UserResponse)
async def register(user_data: UserRegister):
    """Register a new user"""
    # Check if user already exists
    existing_user = await User.find_one(User.email == user_data.email)
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    existing_username = await User.find_one(User.username == user_data.username)
    if existing_username:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already taken"
        )
    
    # Create new user
    hashed_password = get_password_hash(user_data.password)
    user = User(
        email=user_data.email,
        username=user_data.username,
        full_name=user_data.full_name,
        hashed_password=hashed_password,
    )
    
    await user.create()
    
    return UserResponse(
        id=str(user.id),
        email=user.email,
        username=user.username,
        full_name=user.full_name,
        is_active=user.is_active,
        is_superuser=user.is_superuser,
        avatar_url=user.avatar_url,
        bio=user.bio,
    )


@router.get("/me", response_model=UserResponse)
async def read_users_me(current_user: User = Depends(get_current_user)):
    """Get current user information"""
    return UserResponse(
        id=str(current_user.id),
        email=current_user.email,
        username=current_user.username,
        full_name=current_user.full_name,
        is_active=current_user.is_active,
        is_superuser=current_user.is_superuser,
        avatar_url=current_user.avatar_url,
        bio=current_user.bio,
    )


@router.put("/me", response_model=UserResponse)
async def update_user_me(
    user_update: UserUpdate,
    current_user: User = Depends(get_current_user)
):
    """Update current user information"""
    update_data = user_update.dict(exclude_unset=True)
    
    for field, value in update_data.items():
        setattr(current_user, field, value)
    
    current_user.updated_at = datetime.utcnow()
    await current_user.save()
    
    return UserResponse(
        id=str(current_user.id),
        email=current_user.email,
        username=current_user.username,
        full_name=current_user.full_name,
        is_active=current_user.is_active,
        is_superuser=current_user.is_superuser,
        avatar_url=current_user.avatar_url,
        bio=current_user.bio,
    )


@router.post("/change-password")
async def change_password(
    password_data: PasswordChange,
    current_user: User = Depends(get_current_user)
):
    """Change user password"""
    if not verify_password(password_data.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect current password"
        )
    
    current_user.hashed_password = get_password_hash(password_data.new_password)
    current_user.updated_at = datetime.utcnow()
    await current_user.save()
    
    return {"message": "Password updated successfully"}


@router.post("/logout")
async def logout(request: Request, current_user: User = Depends(get_current_user)):
    """Invalidate current JWT by blacklisting its JTI and removing the Redis session.
    Clients should also discard the token locally.
    """
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return {"message": "Logged out (no bearer token found). Please discard token on client."}
    token = auth_header.split(" ", 1)[1]
    payload = decode_token(token)
    if payload and payload.get("jti"):
        jti = payload["jti"]
        try:
            from ...utils.session import delete_session, blacklist_jti
            # Delete the server-side session and blacklist the token JTI
            await delete_session(jti)
            # Blacklist for up to 8 days (matches default access token expiry)
            await blacklist_jti(jti, ttl_seconds=60 * 60 * 24 * 8)
        except Exception:
            # Best-effort logout; still advise client to drop the token
            pass
        return {"message": "Logged out successfully"}
    return {"message": "Logged out"}