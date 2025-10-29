"""
AI Integration Service for natural language processing and prompt interpretation.
"""

import os
import json
import asyncio
from typing import Dict, List, Any, Optional, Tuple
from dataclasses import dataclass
from enum import Enum
import openai
from openai import AsyncOpenAI

from ..core.logging import get_logger
from ..core.monitoring import performance_monitor, error_tracker
from ..core.config import settings

logger = get_logger("ai_integration")


class RequestType(Enum):
    """Types of data collection requests."""
    WEB_SCRAPING = "web_scraping"
    DATA_ANALYSIS = "data_analysis"
    FILE_PROCESSING = "file_processing"
    UNKNOWN = "unknown"


@dataclass
class ScrapingTarget:
    """Represents a web scraping target."""
    url: str
    description: str
    data_points: List[str]
    confidence: float
    estimated_records: Optional[int] = None


@dataclass
class AIPromptResponse:
    """Response from AI prompt interpretation."""
    request_type: RequestType
    intent: str
    confidence: float
    parameters: Dict[str, Any]
    scraping_targets: List[ScrapingTarget] = None
    suggested_sources: List[str] = None
    data_requirements: Dict[str, Any] = None
    estimated_complexity: str = "medium"  # low, medium, high


class AIIntegrationService:
    """Service for AI-powered prompt interpretation and data suggestions."""
    
    def __init__(self):
        self.client = None
        self._initialize_client()
    
    def _initialize_client(self):
        """Initialize OpenAI client."""
        try:
            api_key = getattr(settings, 'OPENAI_API_KEY', None) or os.getenv('OPENAI_API_KEY')
            if not api_key:
                logger.warning("OpenAI API key not found. AI features will be disabled.")
                return
            
            self.client = AsyncOpenAI(api_key=api_key)
            logger.info("OpenAI client initialized successfully")
            
        except Exception as e:
            logger.error("Failed to initialize OpenAI client", exc_info=True)
            error_tracker.record_error(e, {"context": "ai_client_init"})
    
    async def interpret_prompt(self, user_prompt: str, user_context: Dict[str, Any] = None) -> AIPromptResponse:
        """
        Interpret a natural language prompt for data collection or analysis.
        
        Args:
            user_prompt: The user's natural language request
            user_context: Additional context about the user and their needs
            
        Returns:
            AIPromptResponse with interpreted intent and suggested actions
        """
        if not self.client:
            logger.warning("AI client not available, returning fallback response")
            return self._create_fallback_response(user_prompt)
        
        try:
            # Create system prompt for data collection interpretation
            system_prompt = self._create_system_prompt()
            
            # Create user message with context
            user_message = self._create_user_message(user_prompt, user_context)
            
            # Call OpenAI API
            response = await self.client.chat.completions.create(
                model="gpt-4-turbo-preview",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_message}
                ],
                temperature=0.3,
                max_tokens=2000,
                response_format={"type": "json_object"}
            )
            
            # Parse response
            response_content = response.choices[0].message.content
            parsed_response = json.loads(response_content)
            
            # Convert to AIPromptResponse
            ai_response = self._parse_ai_response(parsed_response, user_prompt)
            
            logger.info(
                "AI prompt interpretation completed",
                extra={
                    "request_type": ai_response.request_type.value,
                    "confidence": ai_response.confidence,
                    "intent": ai_response.intent[:100]  # First 100 chars
                }
            )
            
            return ai_response
            
        except Exception as e:
            logger.error("AI prompt interpretation failed", exc_info=True)
            error_tracker.record_error(e, {
                "context": "ai_prompt_interpretation",
                "prompt": user_prompt[:100]  # First 100 chars for privacy
            })
            return self._create_fallback_response(user_prompt)
    
    async def suggest_data_sources(self, intent: str, domain: str = None) -> List[Dict[str, Any]]:
        """
        Suggest potential data sources for a given intent.
        
        Args:
            intent: The interpreted user intent
            domain: Optional domain/industry context
            
        Returns:
            List of suggested data sources with metadata
        """
        if not self.client:
            return self._get_fallback_sources(intent, domain)
        
        try:
            system_prompt = """You are a data source recommendation expert. Given a user's intent and optional domain, 
            suggest relevant websites, APIs, or data sources that could provide the requested information.
            
            Return a JSON object with a 'sources' array containing objects with:
            - url: The website or API URL
            - name: Human-readable name
            - description: What data it provides
            - reliability: Score 1-10
            - data_format: Expected format (html, json, csv, etc.)
            - access_method: How to access (scraping, api, download)
            - estimated_records: Rough estimate of available records
            - update_frequency: How often data is updated
            """
            
            user_message = f"Intent: {intent}"
            if domain:
                user_message += f"\nDomain: {domain}"
            
            response = await self.client.chat.completions.create(
                model="gpt-4-turbo-preview",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_message}
                ],
                temperature=0.4,
                max_tokens=1500,
                response_format={"type": "json_object"}
            )
            
            response_content = response.choices[0].message.content
            parsed_response = json.loads(response_content)
            
            return parsed_response.get("sources", [])
            
        except Exception as e:
            logger.error("Data source suggestion failed", exc_info=True)
            error_tracker.record_error(e, {"context": "ai_source_suggestion"})
            return self._get_fallback_sources(intent, domain)
    
    async def generate_scraping_plan(self, target_url: str, data_requirements: Dict[str, Any]) -> Dict[str, Any]:
        """
        Generate a detailed scraping plan for a target URL.
        
        Args:
            target_url: The URL to scrape
            data_requirements: What data to extract
            
        Returns:
            Detailed scraping plan with selectors and strategy
        """
        if not self.client:
            return self._create_fallback_scraping_plan(target_url, data_requirements)
        
        try:
            system_prompt = """You are a web scraping expert. Given a target URL and data requirements,
            create a detailed scraping plan.
            
            Return a JSON object with:
            - strategy: Overall approach (static, dynamic, api)
            - selectors: CSS/XPath selectors for data extraction
            - pagination: How to handle multiple pages
            - rate_limiting: Recommended delays and limits
            - challenges: Potential obstacles (captcha, auth, etc.)
            - estimated_time: Time estimate in minutes
            - data_structure: Expected output structure
            """
            
            user_message = f"Target URL: {target_url}\nData Requirements: {json.dumps(data_requirements)}"
            
            response = await self.client.chat.completions.create(
                model="gpt-4-turbo-preview",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_message}
                ],
                temperature=0.2,
                max_tokens=1500,
                response_format={"type": "json_object"}
            )
            
            response_content = response.choices[0].message.content
            return json.loads(response_content)
            
        except Exception as e:
            logger.error("Scraping plan generation failed", exc_info=True)
            error_tracker.record_error(e, {"context": "ai_scraping_plan"})
            return self._create_fallback_scraping_plan(target_url, data_requirements)
    
    async def analyze_data_quality(self, data_sample: Dict[str, Any]) -> Dict[str, Any]:
        """
        Analyze data quality and suggest improvements.
        
        Args:
            data_sample: Sample of the collected data
            
        Returns:
            Quality analysis and improvement suggestions
        """
        if not self.client:
            return self._create_fallback_quality_analysis(data_sample)
        
        try:
            system_prompt = """You are a data quality expert. Analyze the provided data sample and assess its quality.
            
            Return a JSON object with:
            - overall_score: Quality score 1-10
            - issues: Array of identified issues
            - suggestions: Improvement recommendations
            - completeness: Percentage of complete records
            - consistency: Consistency assessment
            - accuracy_indicators: Signs of data accuracy
            - cleaning_steps: Recommended cleaning operations
            """
            
            # Limit data sample size for API call
            sample_str = json.dumps(data_sample)[:2000]  # First 2000 chars
            
            response = await self.client.chat.completions.create(
                model="gpt-4-turbo-preview",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": f"Data Sample: {sample_str}"}
                ],
                temperature=0.2,
                max_tokens=1000,
                response_format={"type": "json_object"}
            )
            
            response_content = response.choices[0].message.content
            return json.loads(response_content)
            
        except Exception as e:
            logger.error("Data quality analysis failed", exc_info=True)
            error_tracker.record_error(e, {"context": "ai_quality_analysis"})
            return self._create_fallback_quality_analysis(data_sample)
    
    def _create_system_prompt(self) -> str:
        """Create system prompt for prompt interpretation."""
        return """You are an AI assistant specialized in interpreting data collection and analysis requests.
        
        Your task is to analyze user prompts and determine:
        1. The type of request (web_scraping, data_analysis, file_processing, unknown)
        2. The user's intent and what they want to achieve
        3. Specific parameters and requirements
        4. Suggested data sources or approaches
        
        For web scraping requests, identify:
        - Target websites or domains
        - Specific data points to collect
        - Estimated complexity and time requirements
        
        Return a JSON object with this structure:
        {
            "request_type": "web_scraping|data_analysis|file_processing|unknown",
            "intent": "Clear description of what the user wants",
            "confidence": 0.0-1.0,
            "parameters": {
                "keywords": ["list", "of", "keywords"],
                "domain": "industry or topic",
                "time_range": "if specified",
                "geographic_scope": "if specified",
                "data_points": ["specific", "data", "fields"]
            },
            "scraping_targets": [
                {
                    "url": "suggested website",
                    "description": "what data it contains",
                    "data_points": ["available", "fields"],
                    "confidence": 0.0-1.0,
                    "estimated_records": 1000
                }
            ],
            "suggested_sources": ["website1.com", "website2.com"],
            "data_requirements": {
                "format": "preferred format",
                "frequency": "update frequency",
                "quality": "quality requirements"
            },
            "estimated_complexity": "low|medium|high"
        }"""
    
    def _create_user_message(self, prompt: str, context: Dict[str, Any] = None) -> str:
        """Create user message with context."""
        message = f"User Request: {prompt}"
        
        if context:
            message += f"\n\nAdditional Context: {json.dumps(context)}"
        
        return message
    
    def _parse_ai_response(self, response_data: Dict[str, Any], original_prompt: str) -> AIPromptResponse:
        """Parse AI response into AIPromptResponse object."""
        try:
            request_type = RequestType(response_data.get("request_type", "unknown"))
        except ValueError:
            request_type = RequestType.UNKNOWN
        
        scraping_targets = []
        if response_data.get("scraping_targets"):
            for target_data in response_data["scraping_targets"]:
                scraping_targets.append(ScrapingTarget(
                    url=target_data.get("url", ""),
                    description=target_data.get("description", ""),
                    data_points=target_data.get("data_points", []),
                    confidence=target_data.get("confidence", 0.5),
                    estimated_records=target_data.get("estimated_records")
                ))
        
        return AIPromptResponse(
            request_type=request_type,
            intent=response_data.get("intent", "Unable to determine intent"),
            confidence=response_data.get("confidence", 0.5),
            parameters=response_data.get("parameters", {}),
            scraping_targets=scraping_targets,
            suggested_sources=response_data.get("suggested_sources", []),
            data_requirements=response_data.get("data_requirements", {}),
            estimated_complexity=response_data.get("estimated_complexity", "medium")
        )
    
    def _create_fallback_response(self, prompt: str) -> AIPromptResponse:
        """Create fallback response when AI is unavailable."""
        # Simple keyword-based classification
        prompt_lower = prompt.lower()
        
        if any(word in prompt_lower for word in ["scrape", "collect", "gather", "extract", "crawl"]):
            request_type = RequestType.WEB_SCRAPING
            intent = "Data collection request detected"
        elif any(word in prompt_lower for word in ["analyze", "analysis", "statistics", "insights"]):
            request_type = RequestType.DATA_ANALYSIS
            intent = "Data analysis request detected"
        elif any(word in prompt_lower for word in ["file", "upload", "csv", "excel", "process"]):
            request_type = RequestType.FILE_PROCESSING
            intent = "File processing request detected"
        else:
            request_type = RequestType.UNKNOWN
            intent = "Unable to classify request without AI assistance"
        
        return AIPromptResponse(
            request_type=request_type,
            intent=intent,
            confidence=0.3,  # Low confidence for fallback
            parameters={"original_prompt": prompt},
            estimated_complexity="medium"
        )
    
    def _get_fallback_sources(self, intent: str, domain: str = None) -> List[Dict[str, Any]]:
        """Get fallback data sources when AI is unavailable."""
        # Basic fallback sources
        return [
            {
                "url": "https://www.google.com",
                "name": "Google Search",
                "description": "General web search",
                "reliability": 7,
                "data_format": "html",
                "access_method": "scraping",
                "estimated_records": 1000000,
                "update_frequency": "real-time"
            }
        ]
    
    def _create_fallback_scraping_plan(self, url: str, requirements: Dict[str, Any]) -> Dict[str, Any]:
        """Create fallback scraping plan."""
        return {
            "strategy": "static",
            "selectors": {"title": "h1", "content": "p"},
            "pagination": {"method": "none"},
            "rate_limiting": {"delay": 1, "max_requests": 100},
            "challenges": ["Unknown without AI analysis"],
            "estimated_time": 30,
            "data_structure": {"format": "json", "fields": list(requirements.keys())}
        }
    
    def _create_fallback_quality_analysis(self, data_sample: Dict[str, Any]) -> Dict[str, Any]:
        """Create fallback quality analysis."""
        return {
            "overall_score": 7,
            "issues": ["Unable to analyze without AI"],
            "suggestions": ["Manual review recommended"],
            "completeness": 80,
            "consistency": "Unknown",
            "accuracy_indicators": ["Manual verification needed"],
            "cleaning_steps": ["Basic validation", "Duplicate removal"]
        }


# Global AI service instance
ai_service = AIIntegrationService()