from __future__ import annotations

from beanie import Indexed
from pydantic import EmailStr, Field
from typing import Optional, List
from datetime import datetime

from .base import BaseDocument


class User(BaseDocument):
    """User document model"""
    
    email: Indexed(EmailStr, unique=True)  # type: ignore
    username: Indexed(str, unique=True)  # type: ignore
    full_name: Optional[str] = None
    hashed_password: str
    is_active: bool = True
    is_superuser: bool = False
    
    # Profile information
    avatar_url: Optional[str] = None
    bio: Optional[str] = None
    
    # Activity tracking
    last_login: Optional[datetime] = None
    login_count: int = 0
    
    class Settings:
        name = "users"
        
    def __repr__(self) -> str:
        return f"<User(email={self.email}, username={self.username})>"