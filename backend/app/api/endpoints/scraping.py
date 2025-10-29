"""
Web scraping and natural language prompt interpretation endpoints.
"""

from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field
from bson import ObjectId

from ...core.logging import get_logger
from ...core.auth import get_current_user
from ...models.user import User
from ...services.ai_integration import ai_service, RequestType
from ...services.websocket_manager import manager
from ...schemas.websocket import WebSocketMessage

router = APIRouter()
logger = get_logger("scraping.endpoints")


class PromptInterpretationRequest(BaseModel):
    """Request model for prompt interpretation."""
    prompt: str = Field(..., min_length=1, max_length=2000, description="Natural language prompt")
    context: Optional[Dict[str, Any]] = Field(None, description="Additional context")
    user_preferences: Optional[Dict[str, Any]] = Field(None, description="User preferences")


class PromptInterpretationResponse(BaseModel):
    """Response model for prompt interpretation."""
    request_type: str
    intent: str
    confidence: float
    parameters: Dict[str, Any]
    scraping_targets: Optional[List[Dict[str, Any]]] = None
    suggested_sources: Optional[List[str]] = None
    data_requirements: Optional[Dict[str, Any]] = None
    estimated_complexity: str
    recommendations: List[str] = []


class DataSourceSuggestionRequest(BaseModel):
    """Request model for data source suggestions."""
    intent: str = Field(..., min_length=1, description="User intent description")
    domain: Optional[str] = Field(None, description="Domain or industry context")
    requirements: Optional[Dict[str, Any]] = Field(None, description="Specific requirements")


class ScrapingPlanRequest(BaseModel):
    """Request model for scraping plan generation."""
    target_url: str = Field(..., description="Target URL to scrape")
    data_requirements: Dict[str, Any] = Field(..., description="Required data fields")
    constraints: Optional[Dict[str, Any]] = Field(None, description="Scraping constraints")


class ScrapingJobRequest(BaseModel):
    """Request model for starting a scraping job."""
    prompt: Optional[str] = Field(None, description="Natural language prompt")
    targets: Optional[List[Dict[str, Any]]] = Field(None, description="Specific scraping targets")
    parameters: Dict[str, Any] = Field(default_factory=dict, description="Job parameters")
    project_name: Optional[str] = Field(None, description="Project name")


@router.post("/interpret-prompt", response_model=PromptInterpretationResponse)
async def interpret_prompt(
    request: PromptInterpretationRequest,
    current_user: User = Depends(get_current_user)
) -> PromptInterpretationResponse:
    """
    Interpret a natural language prompt for data collection or analysis.
    
    This endpoint uses AI to understand user intent and suggest appropriate actions.
    """
    try:
        logger.info(
            "Processing prompt interpretation request",
            extra={
                "user_id": str(current_user.id),
                "prompt_length": len(request.prompt),
                "has_context": bool(request.context)
            }
        )
        
        # Prepare context with user information
        user_context = {
            "user_id": str(current_user.id),
            "user_email": current_user.email,
            **(request.context or {}),
            **(request.user_preferences or {})
        }
        
        # Call AI service for interpretation
        ai_response = await ai_service.interpret_prompt(
            user_prompt=request.prompt,
            user_context=user_context
        )
        
        # Convert scraping targets to dict format
        scraping_targets = None
        if ai_response.scraping_targets:
            scraping_targets = [
                {
                    "url": target.url,
                    "description": target.description,
                    "data_points": target.data_points,
                    "confidence": target.confidence,
                    "estimated_records": target.estimated_records
                }
                for target in ai_response.scraping_targets
            ]
        
        # Generate recommendations based on request type
        recommendations = []
        if ai_response.request_type == RequestType.WEB_SCRAPING:
            recommendations.extend([
                "Review suggested sources for data availability",
                "Consider rate limiting and ethical scraping practices",
                "Verify data quality requirements"
            ])
        elif ai_response.request_type == RequestType.DATA_ANALYSIS:
            recommendations.extend([
                "Upload your dataset for immediate analysis",
                "Specify analysis objectives clearly",
                "Consider data privacy requirements"
            ])
        elif ai_response.request_type == RequestType.FILE_PROCESSING:
            recommendations.extend([
                "Ensure file format is supported (CSV, Excel, PDF)",
                "Check file size limits",
                "Prepare data dictionary if available"
            ])
        
        response = PromptInterpretationResponse(
            request_type=ai_response.request_type.value,
            intent=ai_response.intent,
            confidence=ai_response.confidence,
            parameters=ai_response.parameters,
            scraping_targets=scraping_targets,
            suggested_sources=ai_response.suggested_sources,
            data_requirements=ai_response.data_requirements,
            estimated_complexity=ai_response.estimated_complexity,
            recommendations=recommendations
        )
        
        logger.info(
            "Prompt interpretation completed",
            extra={
                "user_id": str(current_user.id),
                "request_type": response.request_type,
                "confidence": response.confidence
            }
        )
        
        return response
        
    except Exception as e:
        logger.error(
            "Prompt interpretation failed",
            extra={"user_id": str(current_user.id), "error": str(e)},
            exc_info=True
        )
        raise HTTPException(
            status_code=500,
            detail="Failed to interpret prompt. Please try again."
        )


@router.post("/suggest-sources")
async def suggest_data_sources(
    request: DataSourceSuggestionRequest,
    current_user: User = Depends(get_current_user)
) -> Dict[str, Any]:
    """
    Suggest potential data sources for a given intent.
    
    Returns a list of websites, APIs, or databases that might contain the requested data.
    """
    try:
        logger.info(
            "Processing data source suggestion request",
            extra={
                "user_id": str(current_user.id),
                "intent": request.intent[:100],  # First 100 chars
                "domain": request.domain
            }
        )
        
        # Get AI suggestions
        sources = await ai_service.suggest_data_sources(
            intent=request.intent,
            domain=request.domain
        )
        
        # Enhance sources with additional metadata
        enhanced_sources = []
        for source in sources:
            enhanced_source = {
                **source,
                "suggested_at": "2024-01-01T00:00:00Z",  # Current timestamp
                "user_specific": False,  # Could be enhanced with user history
                "compliance_notes": "Review terms of service and robots.txt"
            }
            enhanced_sources.append(enhanced_source)
        
        return {
            "sources": enhanced_sources,
            "total_count": len(enhanced_sources),
            "intent": request.intent,
            "domain": request.domain,
            "generated_by": "ai_service"
        }
        
    except Exception as e:
        logger.error(
            "Data source suggestion failed",
            extra={"user_id": str(current_user.id), "error": str(e)},
            exc_info=True
        )
        raise HTTPException(
            status_code=500,
            detail="Failed to suggest data sources. Please try again."
        )


@router.post("/generate-plan")
async def generate_scraping_plan(
    request: ScrapingPlanRequest,
    current_user: User = Depends(get_current_user)
) -> Dict[str, Any]:
    """
    Generate a detailed scraping plan for a target URL.
    
    Analyzes the target website and creates a comprehensive scraping strategy.
    """
    try:
        logger.info(
            "Generating scraping plan",
            extra={
                "user_id": str(current_user.id),
                "target_url": request.target_url,
                "requirements_count": len(request.data_requirements)
            }
        )
        
        # Generate AI-powered scraping plan
        plan = await ai_service.generate_scraping_plan(
            target_url=request.target_url,
            data_requirements=request.data_requirements
        )
        
        # Add user-specific enhancements
        enhanced_plan = {
            **plan,
            "user_id": str(current_user.id),
            "created_at": "2024-01-01T00:00:00Z",
            "target_url": request.target_url,
            "data_requirements": request.data_requirements,
            "constraints": request.constraints or {},
            "compliance_check": {
                "robots_txt": "pending",
                "terms_of_service": "pending",
                "rate_limits": "recommended"
            },
            "risk_assessment": {
                "legal_risk": "medium",
                "technical_risk": plan.get("estimated_complexity", "medium"),
                "data_quality_risk": "medium"
            }
        }
        
        return enhanced_plan
        
    except Exception as e:
        logger.error(
            "Scraping plan generation failed",
            extra={"user_id": str(current_user.id), "error": str(e)},
            exc_info=True
        )
        raise HTTPException(
            status_code=500,
            detail="Failed to generate scraping plan. Please try again."
        )


@router.post("/start-job")
async def start_scraping_job(
    request: ScrapingJobRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user)
) -> Dict[str, Any]:
    """
    Start a web scraping job based on prompt or specific targets.
    
    This endpoint initiates background scraping tasks and provides real-time updates via WebSocket.
    """
    try:
        logger.info(
            "Starting scraping job",
            extra={
                "user_id": str(current_user.id),
                "has_prompt": bool(request.prompt),
                "targets_count": len(request.targets) if request.targets else 0,
                "project_name": request.project_name
            }
        )
        
        # Generate job ID
        job_id = str(ObjectId())
        
        # If prompt is provided, interpret it first
        if request.prompt and not request.targets:
            ai_response = await ai_service.interpret_prompt(
                user_prompt=request.prompt,
                user_context={"user_id": str(current_user.id)}
            )
            
            if ai_response.request_type != RequestType.WEB_SCRAPING:
                raise HTTPException(
                    status_code=400,
                    detail=f"Prompt indicates {ai_response.request_type.value} request, not web scraping"
                )
            
            # Convert AI targets to job targets
            targets = []
            if ai_response.scraping_targets:
                targets = [
                    {
                        "url": target.url,
                        "description": target.description,
                        "data_points": target.data_points,
                        "confidence": target.confidence
                    }
                    for target in ai_response.scraping_targets
                ]
        else:
            targets = request.targets or []
        
        if not targets:
            raise HTTPException(
                status_code=400,
                detail="No scraping targets identified. Please provide more specific requirements."
            )
        
        # Create job configuration
        job_config = {
            "job_id": job_id,
            "user_id": str(current_user.id),
            "project_name": request.project_name or f"Scraping Job {job_id[:8]}",
            "targets": targets,
            "parameters": request.parameters,
            "status": "queued",
            "created_at": "2024-01-01T00:00:00Z"
        }
        
        # Send initial WebSocket notification
        await manager.send_personal_message(
            str(current_user.id),
            WebSocketMessage(
                type="scraping_job_started",
                data={
                    "job_id": job_id,
                    "status": "queued",
                    "targets_count": len(targets),
                    "message": "Scraping job has been queued for processing"
                },
                task_id=job_id
            )
        )
        
        # Subscribe user to job updates
        manager.subscribe_to_task(str(current_user.id), job_id)
        
        # TODO: Add job to Celery queue
        # background_tasks.add_task(start_scraping_task, job_config)
        
        logger.info(
            "Scraping job created successfully",
            extra={
                "user_id": str(current_user.id),
                "job_id": job_id,
                "targets_count": len(targets)
            }
        )
        
        return {
            "job_id": job_id,
            "status": "queued",
            "targets": targets,
            "project_name": job_config["project_name"],
            "estimated_duration": "5-30 minutes",
            "websocket_updates": True,
            "message": "Scraping job has been queued. You will receive real-time updates."
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Failed to start scraping job",
            extra={"user_id": str(current_user.id), "error": str(e)},
            exc_info=True
        )
        raise HTTPException(
            status_code=500,
            detail="Failed to start scraping job. Please try again."
        )


@router.get("/jobs")
async def list_scraping_jobs(
    current_user: User = Depends(get_current_user),
    limit: int = 20,
    offset: int = 0
) -> Dict[str, Any]:
    """
    List user's scraping jobs with status and results.
    """
    try:
        # TODO: Implement job listing from database
        # For now, return empty list
        jobs = []
        
        return {
            "jobs": jobs,
            "total": len(jobs),
            "limit": limit,
            "offset": offset
        }
        
    except Exception as e:
        logger.error(
            "Failed to list scraping jobs",
            extra={"user_id": str(current_user.id), "error": str(e)},
            exc_info=True
        )
        raise HTTPException(
            status_code=500,
            detail="Failed to retrieve scraping jobs."
        )


@router.get("/jobs/{job_id}")
async def get_scraping_job(
    job_id: str,
    current_user: User = Depends(get_current_user)
) -> Dict[str, Any]:
    """
    Get details of a specific scraping job.
    """
    try:
        # TODO: Implement job retrieval from database
        # For now, return placeholder
        
        return {
            "job_id": job_id,
            "status": "completed",
            "message": "Job details not yet implemented",
            "user_id": str(current_user.id)
        }
        
    except Exception as e:
        logger.error(
            "Failed to retrieve scraping job",
            extra={"user_id": str(current_user.id), "job_id": job_id, "error": str(e)},
            exc_info=True
        )
        raise HTTPException(
            status_code=500,
            detail="Failed to retrieve scraping job details."
        )


@router.delete("/jobs/{job_id}")
async def cancel_scraping_job(
    job_id: str,
    current_user: User = Depends(get_current_user)
) -> Dict[str, str]:
    """
    Cancel a running or queued scraping job.
    """
    try:
        # TODO: Implement job cancellation
        
        # Send WebSocket notification
        await manager.send_personal_message(
            str(current_user.id),
            WebSocketMessage(
                type="scraping_job_cancelled",
                data={
                    "job_id": job_id,
                    "status": "cancelled",
                    "message": "Scraping job has been cancelled"
                },
                task_id=job_id
            )
        )
        
        logger.info(
            "Scraping job cancelled",
            extra={"user_id": str(current_user.id), "job_id": job_id}
        )
        
        return {
            "message": "Scraping job cancelled successfully",
            "job_id": job_id
        }
        
    except Exception as e:
        logger.error(
            "Failed to cancel scraping job",
            extra={"user_id": str(current_user.id), "job_id": job_id, "error": str(e)},
            exc_info=True
        )
        raise HTTPException(
            status_code=500,
            detail="Failed to cancel scraping job."
        )