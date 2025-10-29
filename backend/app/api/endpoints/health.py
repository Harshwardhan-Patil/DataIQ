from fastapi import APIRouter

router = APIRouter()


@router.get("/", tags=["health"])
async def health_root():
    return {"status": "ok"}


@router.get("/liveness", tags=["health"]) 
async def liveness():
    return {"status": "alive"}


@router.get("/readiness", tags=["health"]) 
async def readiness():
    # In the future, add checks for DB connectivity, cache, external services, etc.
    return {"status": "ready"}

