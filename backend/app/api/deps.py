# Import the actual auth functions from core.auth
from ..core.auth import get_current_user, get_optional_current_user

# Re-export for convenience
__all__ = ["get_current_user", "get_optional_current_user"]