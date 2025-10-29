import asyncio
import aiohttp
import re
from typing import Dict, List, Optional, Any
from urllib.parse import urljoin, urlparse
from bs4 import BeautifulSoup
from dataclasses import dataclass
from datetime import datetime
import ssl
import certifi

from app.core.logging import logger
from app.services.ai_service import ai_service

@dataclass
class SourceCredibility:
    """Source credibility assessment"""
    score: float  # 0-100
    factors: Dict[str, Any]
    recommendations: List[str]
    warnings: List[str]
    
@dataclass
class SourcePreview:
    """Web source preview information"""
    url: str
    title: str
    description: str
    content_preview: str
    data_tables: List[Dict[str, Any]]
    credibility: SourceCredibility
    technical_info: Dict[str, Any]
    scraping_feasibility: Dict[str, Any]

class SourcePreviewService:
    """Service for previewing and assessing web sources before scraping"""
    
    def __init__(self):
        self.session: Optional[aiohttp.ClientSession] = None
        self.timeout = aiohttp.ClientTimeout(total=30)
        
        # SSL context for secure connections
        self.ssl_context = ssl.create_default_context(cafile=certifi.where())
        
        # Common headers to appear more like a regular browser
        self.headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.5',
            'Accept-Encoding': 'gzip, deflate',
            'Connection': 'keep-alive',
            'Upgrade-Insecure-Requests': '1',
        }
    
    async def __aenter__(self):
        """Async context manager entry"""
        self.session = aiohttp.ClientSession(
            timeout=self.timeout,
            headers=self.headers,
            connector=aiohttp.TCPConnector(ssl=self.ssl_context)
        )
        return self
    
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Async context manager exit"""
        if self.session:
            await self.session.close()
    
    async def preview_source(self, url: str, user_query: str = "") -> SourcePreview:
        """
        Generate comprehensive preview of a web source
        
        Args:
            url: Target URL to preview
            user_query: User's data collection query for context
            
        Returns:
            SourcePreview with all assessment information
        """
        try:
            logger.info(f"Previewing source: {url}")
            
            # Fetch page content
            page_content = await self._fetch_page_content(url)
            
            # Parse HTML content
            soup = BeautifulSoup(page_content['html'], 'html.parser')
            
            # Extract basic information
            title = self._extract_title(soup)
            description = self._extract_description(soup)
            content_preview = self._extract_content_preview(soup)
            
            # Find data tables
            data_tables = self._extract_data_tables(soup)
            
            # Assess credibility
            credibility = await self._assess_credibility(url, soup, page_content)
            
            # Technical analysis
            technical_info = self._analyze_technical_aspects(page_content, soup)
            
            # Scraping feasibility
            scraping_feasibility = await self._assess_scraping_feasibility(
                url, soup, page_content, user_query
            )
            
            return SourcePreview(
                url=url,
                title=title,
                description=description,
                content_preview=content_preview,
                data_tables=data_tables,
                credibility=credibility,
                technical_info=technical_info,
                scraping_feasibility=scraping_feasibility
            )
            
        except Exception as e:
            logger.error(f"Error previewing source {url}: {e}")
            raise
    
    async def _fetch_page_content(self, url: str) -> Dict[str, Any]:
        """Fetch page content with error handling"""
        if not self.session:
            raise RuntimeError("Session not initialized. Use async context manager.")
        
        try:
            async with self.session.get(url) as response:
                # Check if request was successful
                response.raise_for_status()
                
                # Get content
                html = await response.text()
                
                return {
                    'html': html,
                    'status_code': response.status,
                    'headers': dict(response.headers),
                    'url': str(response.url),
                    'content_type': response.headers.get('content-type', ''),
                    'content_length': len(html)
                }
                
        except aiohttp.ClientError as e:
            logger.error(f"HTTP error fetching {url}: {e}")
            raise
        except Exception as e:
            logger.error(f"Unexpected error fetching {url}: {e}")
            raise
    
    def _extract_title(self, soup: BeautifulSoup) -> str:
        """Extract page title"""
        title_tag = soup.find('title')
        if title_tag:
            return title_tag.get_text().strip()
        
        # Fallback to h1
        h1_tag = soup.find('h1')
        if h1_tag:
            return h1_tag.get_text().strip()
        
        return "No title found"
    
    def _extract_description(self, soup: BeautifulSoup) -> str:
        """Extract page description"""
        # Try meta description first
        meta_desc = soup.find('meta', attrs={'name': 'description'})
        if meta_desc and meta_desc.get('content'):
            return meta_desc['content'].strip()
        
        # Try Open Graph description
        og_desc = soup.find('meta', attrs={'property': 'og:description'})
        if og_desc and og_desc.get('content'):
            return og_desc['content'].strip()
        
        # Fallback to first paragraph
        first_p = soup.find('p')
        if first_p:
            text = first_p.get_text().strip()
            return text[:200] + "..." if len(text) > 200 else text
        
        return "No description available"
    
    def _extract_content_preview(self, soup: BeautifulSoup) -> str:
        """Extract content preview"""
        # Remove script and style elements
        for script in soup(["script", "style"]):
            script.decompose()
        
        # Get text content
        text = soup.get_text()
        
        # Clean up whitespace
        lines = (line.strip() for line in text.splitlines())
        chunks = (phrase.strip() for line in lines for phrase in line.split("  "))
        text = ' '.join(chunk for chunk in chunks if chunk)
        
        # Return first 500 characters
        return text[:500] + "..." if len(text) > 500 else text
    
    def _extract_data_tables(self, soup: BeautifulSoup) -> List[Dict[str, Any]]:
        """Extract and analyze data tables"""
        tables = []
        
        for i, table in enumerate(soup.find_all('table')):
            try:
                # Extract headers
                headers = []
                header_row = table.find('tr')
                if header_row:
                    for th in header_row.find_all(['th', 'td']):
                        headers.append(th.get_text().strip())
                
                # Count rows and columns
                rows = table.find_all('tr')
                row_count = len(rows)
                col_count = len(headers) if headers else 0
                
                # Extract sample data (first few rows)
                sample_data = []
                for row in rows[1:4]:  # Skip header, get next 3 rows
                    row_data = []
                    for cell in row.find_all(['td', 'th']):
                        row_data.append(cell.get_text().strip())
                    if row_data:
                        sample_data.append(row_data)
                
                tables.append({
                    'index': i,
                    'headers': headers,
                    'row_count': row_count,
                    'column_count': col_count,
                    'sample_data': sample_data,
                    'has_headers': bool(headers),
                    'estimated_data_quality': self._assess_table_quality(headers, sample_data)
                })
                
            except Exception as e:
                logger.warning(f"Error extracting table {i}: {e}")
                continue
        
        return tables
    
    def _assess_table_quality(self, headers: List[str], sample_data: List[List[str]]) -> Dict[str, Any]:
        """Assess the quality of extracted table data"""
        if not sample_data:
            return {'score': 0, 'issues': ['No data found']}
        
        issues = []
        score = 100
        
        # Check for meaningful headers
        if not headers or all(not h.strip() for h in headers):
            issues.append('No meaningful headers found')
            score -= 20
        
        # Check data consistency
        if sample_data:
            expected_cols = len(sample_data[0])
            for row in sample_data:
                if len(row) != expected_cols:
                    issues.append('Inconsistent column count')
                    score -= 15
                    break
        
        # Check for empty cells
        empty_cells = sum(1 for row in sample_data for cell in row if not cell.strip())
        total_cells = sum(len(row) for row in sample_data)
        if total_cells > 0:
            empty_ratio = empty_cells / total_cells
            if empty_ratio > 0.3:
                issues.append(f'High percentage of empty cells ({empty_ratio:.1%})')
                score -= 20
        
        return {
            'score': max(0, score),
            'issues': issues,
            'empty_cell_ratio': empty_ratio if 'empty_ratio' in locals() else 0
        }
    
    async def _assess_credibility(self, url: str, soup: BeautifulSoup, 
                                page_content: Dict[str, Any]) -> SourceCredibility:
        """Assess source credibility"""
        factors = {}
        score = 50  # Start with neutral score
        recommendations = []
        warnings = []
        
        # Domain analysis
        domain = urlparse(url).netloc.lower()
        factors['domain'] = domain
        
        # Check for HTTPS
        if url.startswith('https://'):
            score += 10
            factors['https'] = True
        else:
            warnings.append('Site does not use HTTPS encryption')
            factors['https'] = False
        
        # Check for common credible domains
        credible_domains = [
            'gov', 'edu', 'org', 'wikipedia.org', 'github.com',
            'stackoverflow.com', 'medium.com', 'reuters.com',
            'bbc.com', 'cnn.com', 'nytimes.com'
        ]
        
        if any(credible in domain for credible in credible_domains):
            score += 15
            factors['known_credible_domain'] = True
        else:
            factors['known_credible_domain'] = False
        
        # Check for contact information
        contact_indicators = ['contact', 'about', 'email', 'phone', 'address']
        has_contact = any(
            indicator in soup.get_text().lower() 
            for indicator in contact_indicators
        )
        
        if has_contact:
            score += 10
            factors['has_contact_info'] = True
        else:
            recommendations.append('Look for contact information to verify legitimacy')
            factors['has_contact_info'] = False
        
        # Check for recent updates
        date_patterns = [
            r'\d{4}-\d{2}-\d{2}',  # YYYY-MM-DD
            r'\d{1,2}/\d{1,2}/\d{4}',  # MM/DD/YYYY
            r'(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}'
        ]
        
        page_text = soup.get_text()
        recent_dates = []
        current_year = datetime.now().year
        
        for pattern in date_patterns:
            matches = re.findall(pattern, page_text, re.IGNORECASE)
            for match in matches:
                if str(current_year) in match or str(current_year - 1) in match:
                    recent_dates.append(match)
        
        if recent_dates:
            score += 5
            factors['has_recent_dates'] = True
            factors['recent_dates_count'] = len(recent_dates)
        else:
            recommendations.append('Check if the data is current and up-to-date')
            factors['has_recent_dates'] = False
        
        # Check for robots.txt compliance
        try:
            robots_url = urljoin(url, '/robots.txt')
            if self.session:
                async with self.session.get(robots_url) as response:
                    if response.status == 200:
                        robots_content = await response.text()
                        if 'Disallow:' in robots_content:
                            warnings.append('Site has robots.txt restrictions')
                            factors['robots_txt_restrictions'] = True
                        else:
                            factors['robots_txt_restrictions'] = False
                    else:
                        factors['robots_txt_exists'] = False
        except:
            factors['robots_txt_check_failed'] = True
        
        # Content quality indicators
        word_count = len(soup.get_text().split())
        factors['word_count'] = word_count
        
        if word_count > 500:
            score += 5
        elif word_count < 100:
            warnings.append('Limited content available')
            score -= 10
        
        # Check for ads/commercial content
        ad_indicators = ['advertisement', 'sponsored', 'ad-', 'google-ad']
        ad_count = sum(
            1 for indicator in ad_indicators
            if indicator in soup.get_text().lower()
        )
        
        if ad_count > 5:
            warnings.append('High commercial content detected')
            score -= 5
        
        factors['ad_indicators'] = ad_count
        
        # Final score normalization
        score = max(0, min(100, score))
        
        # Generate recommendations based on score
        if score < 30:
            recommendations.append('Exercise extreme caution with this source')
            recommendations.append('Verify data through multiple sources')
        elif score < 50:
            recommendations.append('Use with caution and verify key data points')
        elif score < 70:
            recommendations.append('Generally reliable but verify important information')
        else:
            recommendations.append('High credibility source')
        
        return SourceCredibility(
            score=score,
            factors=factors,
            recommendations=recommendations,
            warnings=warnings
        )
    
    def _analyze_technical_aspects(self, page_content: Dict[str, Any], 
                                 soup: BeautifulSoup) -> Dict[str, Any]:
        """Analyze technical aspects of the page"""
        return {
            'content_type': page_content.get('content_type', ''),
            'content_length': page_content.get('content_length', 0),
            'has_javascript': bool(soup.find_all('script')),
            'has_forms': bool(soup.find_all('form')),
            'has_iframes': bool(soup.find_all('iframe')),
            'meta_tags': len(soup.find_all('meta')),
            'external_links': len([
                a for a in soup.find_all('a', href=True)
                if urlparse(a['href']).netloc and 
                urlparse(a['href']).netloc != urlparse(page_content['url']).netloc
            ]),
            'images': len(soup.find_all('img')),
            'load_time_estimate': 'fast' if page_content.get('content_length', 0) < 100000 else 'slow'
        }
    
    async def _assess_scraping_feasibility(self, url: str, soup: BeautifulSoup,
                                         page_content: Dict[str, Any], 
                                         user_query: str) -> Dict[str, Any]:
        """Assess how feasible it is to scrape this source"""
        feasibility = {
            'overall_score': 0,
            'data_availability': 0,
            'technical_complexity': 0,
            'legal_compliance': 0,
            'recommendations': [],
            'challenges': [],
            'estimated_success_rate': 0
        }
        
        # Data availability assessment
        tables = soup.find_all('table')
        structured_data = soup.find_all(['ul', 'ol', 'dl'])
        
        data_score = 0
        if tables:
            data_score += min(50, len(tables) * 10)
            feasibility['recommendations'].append(f'Found {len(tables)} data tables')
        
        if structured_data:
            data_score += min(30, len(structured_data) * 5)
        
        # Check for dynamic content
        if soup.find_all('script'):
            feasibility['challenges'].append('Page contains JavaScript - may need browser automation')
            data_score -= 20
        
        feasibility['data_availability'] = max(0, min(100, data_score))
        
        # Technical complexity
        complexity_score = 100
        
        if soup.find_all('form'):
            complexity_score -= 20
            feasibility['challenges'].append('Forms detected - may require interaction')
        
        if soup.find_all('iframe'):
            complexity_score -= 15
            feasibility['challenges'].append('Embedded content detected')
        
        # Check for anti-bot measures
        anti_bot_indicators = ['captcha', 'recaptcha', 'cloudflare', 'bot detection']
        page_text_lower = soup.get_text().lower()
        
        for indicator in anti_bot_indicators:
            if indicator in page_text_lower:
                complexity_score -= 30
                feasibility['challenges'].append(f'Potential anti-bot measure: {indicator}')
                break
        
        feasibility['technical_complexity'] = max(0, complexity_score)
        
        # Legal compliance (basic check)
        legal_score = 70  # Start optimistic
        
        terms_indicators = ['terms of service', 'terms of use', 'legal', 'copyright']
        if any(term in page_text_lower for term in terms_indicators):
            feasibility['recommendations'].append('Review terms of service before scraping')
            legal_score -= 10
        
        feasibility['legal_compliance'] = legal_score
        
        # Overall assessment
        overall = (
            feasibility['data_availability'] * 0.4 +
            feasibility['technical_complexity'] * 0.4 +
            feasibility['legal_compliance'] * 0.2
        )
        
        feasibility['overall_score'] = overall
        feasibility['estimated_success_rate'] = min(95, max(10, overall))
        
        # AI-powered relevance assessment
        if user_query and ai_service.is_available():
            try:
                relevance = await self._assess_content_relevance(
                    soup.get_text()[:2000], user_query
                )
                feasibility['content_relevance'] = relevance
            except Exception as e:
                logger.warning(f"Could not assess content relevance: {e}")
        
        return feasibility
    
    async def _assess_content_relevance(self, content: str, user_query: str) -> Dict[str, Any]:
        """Use AI to assess how relevant the content is to user's query"""
        prompt = f"""
        Analyze how relevant this web content is to the user's data collection request.
        
        User Query: {user_query}
        
        Web Content (first 2000 chars): {content}
        
        Provide a JSON response with:
        - relevance_score (0-100)
        - relevant_sections (list of content sections that match the query)
        - data_extraction_suggestions (specific recommendations for what data to extract)
        - potential_issues (any problems you foresee)
        """
        
        try:
            response = await ai_service.generate_response(prompt)
            # Parse AI response (assuming it returns JSON)
            import json
            return json.loads(response)
        except Exception as e:
            logger.error(f"AI relevance assessment failed: {e}")
            return {
                'relevance_score': 50,
                'relevant_sections': [],
                'data_extraction_suggestions': [],
                'potential_issues': ['Could not perform AI assessment']
            }

# Global service instance
source_preview_service = SourcePreviewService()
