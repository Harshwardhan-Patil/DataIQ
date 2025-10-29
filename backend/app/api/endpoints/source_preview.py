from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, HttpUrl
from typing import List, Optional, Dict, Any
from app.core.auth import get_current_user
from app.models.user import User
from app.services.source_preview import source_preview_service, SourcePreview
from app.core.logging import logger

router = APIRouter()

class SourcePreviewRequest(BaseModel):
    url: HttpUrl
    user_query: Optional[str] = ""
    include_content: bool = True
    include_tables: bool = True

class CredibilityResponse(BaseModel):
    score: float
    factors: Dict[str, Any]
    recommendations: List[str]
    warnings: List[str]

class DataTableResponse(BaseModel):
    index: int
    headers: List[str]
    row_count: int
    column_count: int
    sample_data: List[List[str]]
    has_headers: bool
    estimated_data_quality: Dict[str, Any]

class TechnicalInfoResponse(BaseModel):
    content_type: str
    content_length: int
    has_javascript: bool
    has_forms: bool
    has_iframes: bool
    meta_tags: int
    external_links: int
    images: int
    load_time_estimate: str

class ScrapingFeasibilityResponse(BaseModel):
    overall_score: float
    data_availability: float
    technical_complexity: float
    legal_compliance: float
    recommendations: List[str]
    challenges: List[str]
    estimated_success_rate: float
    content_relevance: Optional[Dict[str, Any]] = None

class SourcePreviewResponse(BaseModel):
    url: str
    title: str
    description: str
    content_preview: Optional[str] = None
    data_tables: List[DataTableResponse]
    credibility: CredibilityResponse
    technical_info: TechnicalInfoResponse
    scraping_feasibility: ScrapingFeasibilityResponse

class BatchPreviewRequest(BaseModel):
    urls: List[HttpUrl]
    user_query: Optional[str] = ""
    max_concurrent: int = 3

class BatchPreviewResponse(BaseModel):
    results: List[SourcePreviewResponse]
    failed_urls: List[Dict[str, str]]
    summary: Dict[str, Any]

@router.post("/preview", response_model=SourcePreviewResponse)
async def preview_source(
    request: SourcePreviewRequest,
    current_user: User = Depends(get_current_user)
):
    """
    Preview a web source and assess its credibility and scraping feasibility
    """
    try:
        logger.info(f"User {current_user.id} requesting preview for: {request.url}")
        
        async with source_preview_service as service:
            preview = await service.preview_source(
                str(request.url), 
                request.user_query or ""
            )
        
        # Convert to response model
        response = SourcePreviewResponse(
            url=preview.url,
            title=preview.title,
            description=preview.description,
            content_preview=preview.content_preview if request.include_content else None,
            data_tables=[
                DataTableResponse(**table) for table in preview.data_tables
            ] if request.include_tables else [],
            credibility=CredibilityResponse(
                score=preview.credibility.score,
                factors=preview.credibility.factors,
                recommendations=preview.credibility.recommendations,
                warnings=preview.credibility.warnings
            ),
            technical_info=TechnicalInfoResponse(**preview.technical_info),
            scraping_feasibility=ScrapingFeasibilityResponse(**preview.scraping_feasibility)
        )
        
        logger.info(f"Preview completed for {request.url} - Credibility: {preview.credibility.score:.1f}")
        return response
        
    except Exception as e:
        logger.error(f"Error previewing source {request.url}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to preview source: {str(e)}"
        )

@router.post("/batch-preview", response_model=BatchPreviewResponse)
async def batch_preview_sources(
    request: BatchPreviewRequest,
    current_user: User = Depends(get_current_user)
):
    """
    Preview multiple sources in batch with concurrent processing
    """
    if len(request.urls) > 10:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Maximum 10 URLs allowed per batch request"
        )
    
    try:
        logger.info(f"User {current_user.id} requesting batch preview for {len(request.urls)} URLs")
        
        results = []
        failed_urls = []
        
        async with source_preview_service as service:
            # Process URLs with limited concurrency
            import asyncio
            semaphore = asyncio.Semaphore(min(request.max_concurrent, 3))
            
            async def preview_single_url(url: HttpUrl):
                async with semaphore:
                    try:
                        preview = await service.preview_source(
                            str(url), 
                            request.user_query or ""
                        )
                        return SourcePreviewResponse(
                            url=preview.url,
                            title=preview.title,
                            description=preview.description,
                            content_preview=preview.content_preview,
                            data_tables=[DataTableResponse(**table) for table in preview.data_tables],
                            credibility=CredibilityResponse(
                                score=preview.credibility.score,
                                factors=preview.credibility.factors,
                                recommendations=preview.credibility.recommendations,
                                warnings=preview.credibility.warnings
                            ),
                            technical_info=TechnicalInfoResponse(**preview.technical_info),
                            scraping_feasibility=ScrapingFeasibilityResponse(**preview.scraping_feasibility)
                        )
                    except Exception as e:
                        failed_urls.append({
                            "url": str(url),
                            "error": str(e)
                        })
                        return None
            
            # Execute all previews concurrently
            tasks = [preview_single_url(url) for url in request.urls]
            completed_results = await asyncio.gather(*tasks, return_exceptions=True)
            
            # Filter successful results
            results = [result for result in completed_results if result is not None]
        
        # Generate summary
        if results:
            avg_credibility = sum(r.credibility.score for r in results) / len(results)
            avg_feasibility = sum(r.scraping_feasibility.overall_score for r in results) / len(results)
            
            # Find best sources
            best_credibility = max(results, key=lambda r: r.credibility.score)
            best_feasibility = max(results, key=lambda r: r.scraping_feasibility.overall_score)
            
            summary = {
                "total_urls": len(request.urls),
                "successful_previews": len(results),
                "failed_previews": len(failed_urls),
                "average_credibility": round(avg_credibility, 1),
                "average_feasibility": round(avg_feasibility, 1),
                "best_credibility_source": {
                    "url": best_credibility.url,
                    "score": best_credibility.credibility.score
                },
                "best_feasibility_source": {
                    "url": best_feasibility.url,
                    "score": best_feasibility.scraping_feasibility.overall_score
                },
                "total_data_tables": sum(len(r.data_tables) for r in results),
                "sources_with_warnings": len([r for r in results if r.credibility.warnings])
            }
        else:
            summary = {
                "total_urls": len(request.urls),
                "successful_previews": 0,
                "failed_previews": len(failed_urls),
                "message": "No sources could be successfully previewed"
            }
        
        response = BatchPreviewResponse(
            results=results,
            failed_urls=failed_urls,
            summary=summary
        )
        
        logger.info(f"Batch preview completed: {len(results)}/{len(request.urls)} successful")
        return response
        
    except Exception as e:
        logger.error(f"Error in batch preview: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Batch preview failed: {str(e)}"
        )

@router.get("/credibility-check/{url:path}")
async def quick_credibility_check(
    url: str,
    current_user: User = Depends(get_current_user)
):
    """
    Quick credibility assessment without full preview
    """
    try:
        # Validate URL
        if not url.startswith(('http://', 'https://')):
            url = 'https://' + url
        
        async with source_preview_service as service:
            preview = await service.preview_source(url, "")
        
        return {
            "url": url,
            "credibility_score": preview.credibility.score,
            "warnings": preview.credibility.warnings,
            "recommendations": preview.credibility.recommendations[:3],  # Top 3 recommendations
            "key_factors": {
                "https": preview.credibility.factors.get("https", False),
                "known_domain": preview.credibility.factors.get("known_credible_domain", False),
                "has_contact": preview.credibility.factors.get("has_contact_info", False),
                "recent_content": preview.credibility.factors.get("has_recent_dates", False)
            }
        }
        
    except Exception as e:
        logger.error(f"Error in credibility check for {url}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Credibility check failed: {str(e)}"
        )

@router.get("/feasibility-check/{url:path}")
async def quick_feasibility_check(
    url: str,
    user_query: Optional[str] = "",
    current_user: User = Depends(get_current_user)
):
    """
    Quick scraping feasibility assessment
    """
    try:
        # Validate URL
        if not url.startswith(('http://', 'https://')):
            url = 'https://' + url
        
        async with source_preview_service as service:
            preview = await service.preview_source(url, user_query or "")
        
        feasibility = preview.scraping_feasibility
        
        return {
            "url": url,
            "overall_score": feasibility["overall_score"],
            "success_rate_estimate": feasibility["estimated_success_rate"],
            "data_tables_found": len(preview.data_tables),
            "main_challenges": feasibility["challenges"][:3],  # Top 3 challenges
            "key_recommendations": feasibility["recommendations"][:3],  # Top 3 recommendations
            "complexity_level": (
                "Low" if feasibility["technical_complexity"] > 80 else
                "Medium" if feasibility["technical_complexity"] > 50 else
                "High"
            )
        }
        
    except Exception as e:
        logger.error(f"Error in feasibility check for {url}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Feasibility check failed: {str(e)}"
        )
