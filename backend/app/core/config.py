from typing import List, Optional, Union
import json
import secrets

from pydantic import AnyHttpUrl, EmailStr, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    API_V1_STR: str = "/api/v1"
    # Prefer setting SECRET_KEY in env for consistency across restarts.
    SECRET_KEY: str = secrets.token_urlsafe(32)  # dev fallback (override in production)
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 8  # 8 days
    
    # Application settings
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # BACKEND_CORS_ORIGINS can be:
    # - a JSON list string: '["http://localhost", "http://localhost:3000"]'
    # - a comma-separated string: "http://localhost,http://localhost:3000"
    # - a Python list in env loader (if supported)
    # Also accepts ALLOWED_ORIGINS as an alias
    BACKEND_CORS_ORIGINS: List[AnyHttpUrl] = []
    ALLOWED_ORIGINS: Optional[str] = None

    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: Union[str, List[str]], info):
        # If BACKEND_CORS_ORIGINS is empty, try ALLOWED_ORIGINS
        if not v:
            v = info.data.get("ALLOWED_ORIGINS", [])
        
        if isinstance(v, str):
            v = v.strip()
            # Try JSON first
            try:
                parsed = json.loads(v)
                if isinstance(parsed, list):
                    return parsed
            except Exception:
                # Not JSON — treat as comma-separated
                return [i.strip() for i in v.split(",") if i.strip()]
        return v if v else []

    # Database (MongoDB)
    # For Atlas use a connection string like:
    # mongodb+srv://<username>:<password>@cluster0.example.mongodb.net/?retryWrites=true&w=majority
    MONGODB_URL: Optional[str] = None
    MONGODB_DB_NAME: str = "dataiq"

    @field_validator("MONGODB_URL", mode="before")
    @classmethod
    def assemble_mongodb_connection(cls, v: Optional[str]):
        if isinstance(v, str) and v:
            return v
        # Fallback to local MongoDB instance for dev
        return "mongodb://localhost:27017"

    # Security
    ALGORITHM: str = "HS256"

    # First superuser - required (set in env/.env)
    FIRST_SUPERUSER: EmailStr
    FIRST_SUPERUSER_PASSWORD: SecretStr

    # File uploads
    UPLOAD_DIR: str = "uploads"

    # Redis / Celery
    REDIS_URL: str = "redis://localhost:6379/0"
    CELERY_BROKER_URL: Optional[str] = None
    CELERY_RESULT_BACKEND: Optional[str] = None

    @field_validator("CELERY_BROKER_URL", mode="before")
    @classmethod
    def assemble_broker(cls, v: Optional[str], info):
        if isinstance(v, str) and v:
            return v
        return info.data.get("REDIS_URL", "redis://localhost:6379/0")

    @field_validator("CELERY_RESULT_BACKEND", mode="before")
    @classmethod
    def assemble_backend(cls, v: Optional[str], info):
        if isinstance(v, str) and v:
            return v
        return info.data.get("REDIS_URL", "redis://localhost:6379/0")

    model_config = SettingsConfigDict(
        env_file=".env", 
        case_sensitive=True,
        extra="ignore"  # Ignore extra fields in .env
    )


settings = Settings()
