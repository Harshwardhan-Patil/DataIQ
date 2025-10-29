import React from 'react';
import { apiClient } from './api';
import type { SourcePreviewData } from '../components/SourcePreview/SourcePreview';

export interface SourcePreviewRequest {
  url: string;
  user_query?: string;
  include_content?: boolean;
  include_tables?: boolean;
}

export interface BatchPreviewRequest {
  urls: string[];
  user_query?: string;
  max_concurrent?: number;
}

export interface BatchPreviewResponse {
  results: SourcePreviewData[];
  failed_urls: Array<{
    url: string;
    error: string;
  }>;
  summary: {
    total_urls: number;
    successful_previews: number;
    failed_previews: number;
    average_credibility: number;
    average_feasibility: number;
    best_credibility_source?: {
      url: string;
      score: number;
    };
    best_feasibility_source?: {
      url: string;
      score: number;
    };
    total_data_tables: number;
    sources_with_warnings: number;
  };
}

export interface QuickCredibilityResponse {
  url: string;
  credibility_score: number;
  warnings: string[];
  recommendations: string[];
  key_factors: {
    https: boolean;
    known_domain: boolean;
    has_contact: boolean;
    recent_content: boolean;
  };
}

export interface QuickFeasibilityResponse {
  url: string;
  overall_score: number;
  success_rate_estimate: number;
  data_tables_found: number;
  main_challenges: string[];
  key_recommendations: string[];
  complexity_level: 'Low' | 'Medium' | 'High';
}

class SourcePreviewService {
  /**
   * Get comprehensive preview of a web source
   */
  async previewSource(request: SourcePreviewRequest): Promise<SourcePreviewData> {
    const response = await apiClient.post('/api/v1/source-preview/preview', {
      url: request.url,
      user_query: request.user_query || '',
      include_content: request.include_content ?? true,
      include_tables: request.include_tables ?? true
    });
    
    return response.data;
  }

  /**
   * Preview multiple sources in batch
   */
  async batchPreviewSources(request: BatchPreviewRequest): Promise<BatchPreviewResponse> {
    if (request.urls.length > 10) {
      throw new Error('Maximum 10 URLs allowed per batch request');
    }

    const response = await apiClient.post('/api/v1/source-preview/batch-preview', {
      urls: request.urls,
      user_query: request.user_query || '',
      max_concurrent: Math.min(request.max_concurrent || 3, 3)
    });
    
    return response.data;
  }

  /**
   * Quick credibility check without full preview
   */
  async quickCredibilityCheck(url: string): Promise<QuickCredibilityResponse> {
    // Encode URL for path parameter
    const encodedUrl = encodeURIComponent(url);
    const response = await apiClient.get(`/api/v1/source-preview/credibility-check/${encodedUrl}`);
    
    return response.data;
  }

  /**
   * Quick scraping feasibility check
   */
  async quickFeasibilityCheck(url: string, userQuery?: string): Promise<QuickFeasibilityResponse> {
    // Encode URL for path parameter
    const encodedUrl = encodeURIComponent(url);
    const params = userQuery ? { user_query: userQuery } : {};
    
    const response = await apiClient.get(`/api/v1/source-preview/feasibility-check/${encodedUrl}`, {
      params
    });
    
    return response.data;
  }

  /**
   * Validate URL format
   */
  validateUrl(url: string): { isValid: boolean; error?: string; normalizedUrl?: string } {
    try {
      // Add protocol if missing
      let normalizedUrl = url.trim();
      if (!normalizedUrl.startsWith('http://') && !normalizedUrl.startsWith('https://')) {
        normalizedUrl = 'https://' + normalizedUrl;
      }

      // Validate URL
      const urlObj = new URL(normalizedUrl);
      
      // Check for valid protocols
      if (!['http:', 'https:'].includes(urlObj.protocol)) {
        return {
          isValid: false,
          error: 'Only HTTP and HTTPS URLs are supported'
        };
      }

      // Check for valid hostname
      if (!urlObj.hostname || urlObj.hostname.length === 0) {
        return {
          isValid: false,
          error: 'Invalid hostname'
        };
      }

      return {
        isValid: true,
        normalizedUrl
      };
    } catch (error) {
      return {
        isValid: false,
        error: 'Invalid URL format'
      };
    }
  }

  /**
   * Extract domain from URL
   */
  extractDomain(url: string): string {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname;
    } catch {
      return '';
    }
  }

  /**
   * Check if URL is likely to be scrapable based on domain
   */
  isLikelyScrapable(url: string): { 
    scrapable: boolean; 
    reason?: string; 
    confidence: 'high' | 'medium' | 'low';
  } {
    const domain = this.extractDomain(url).toLowerCase();

    // Known difficult domains
    const difficultDomains = [
      'facebook.com',
      'twitter.com',
      'instagram.com',
      'linkedin.com',
      'youtube.com',
      'tiktok.com',
      'snapchat.com'
    ];

    // Known bot-protected domains
    const botProtectedDomains = [
      'cloudflare.com',
      'captcha.com',
      'recaptcha.net'
    ];

    // Known API-first domains
    const apiFirstDomains = [
      'api.',
      'rest.',
      'graphql.'
    ];

    if (difficultDomains.some(d => domain.includes(d))) {
      return {
        scrapable: false,
        reason: 'Social media platforms typically have anti-scraping measures',
        confidence: 'high'
      };
    }

    if (botProtectedDomains.some(d => domain.includes(d))) {
      return {
        scrapable: false,
        reason: 'Domain uses bot protection services',
        confidence: 'high'
      };
    }

    if (apiFirstDomains.some(d => domain.startsWith(d))) {
      return {
        scrapable: false,
        reason: 'API endpoints should be accessed via API calls, not scraping',
        confidence: 'medium'
      };
    }

    // Government and educational domains are usually scrapable
    if (domain.endsWith('.gov') || domain.endsWith('.edu')) {
      return {
        scrapable: true,
        reason: 'Government and educational sites are typically accessible',
        confidence: 'high'
      };
    }

    // Default assessment
    return {
      scrapable: true,
      reason: 'No obvious barriers detected',
      confidence: 'medium'
    };
  }

  /**
   * Generate scraping recommendations based on preview data
   */
  generateScrapingRecommendations(preview: SourcePreviewData): {
    approach: 'simple' | 'browser' | 'api' | 'not_recommended';
    tools: string[];
    considerations: string[];
    estimatedTime: string;
  } {
    const { technical_info, scraping_feasibility, credibility } = preview;

    // Not recommended if very low feasibility or credibility
    if (scraping_feasibility.overall_score < 30 || credibility.score < 20) {
      return {
        approach: 'not_recommended',
        tools: [],
        considerations: [
          'Low success probability',
          'Consider alternative data sources',
          ...scraping_feasibility.challenges
        ],
        estimatedTime: 'N/A'
      };
    }

    // API approach if structured data is available
    if (preview.data_tables.length === 0 && technical_info.has_javascript) {
      return {
        approach: 'api',
        tools: ['API client', 'Postman', 'curl'],
        considerations: [
          'Look for official API documentation',
          'Check for data feeds (RSS, JSON, XML)',
          'Consider contacting site owner for data access'
        ],
        estimatedTime: '1-2 hours'
      };
    }

    // Browser automation if JavaScript heavy
    if (technical_info.has_javascript || technical_info.has_forms) {
      return {
        approach: 'browser',
        tools: ['Selenium', 'Playwright', 'Puppeteer'],
        considerations: [
          'Handle dynamic content loading',
          'Implement proper wait strategies',
          'Consider rate limiting',
          'Monitor for anti-bot measures'
        ],
        estimatedTime: '4-8 hours'
      };
    }

    // Simple HTTP scraping for static content
    return {
      approach: 'simple',
      tools: ['BeautifulSoup', 'Scrapy', 'requests'],
      considerations: [
        'Respect robots.txt',
        'Implement polite crawling delays',
        'Handle pagination if present',
        'Monitor for structure changes'
      ],
      estimatedTime: '2-4 hours'
    };
  }
}

// Create singleton instance
export const sourcePreviewService = new SourcePreviewService();

// React hooks for source preview functionality
export function useSourcePreview() {
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const previewSource = React.useCallback(async (request: SourcePreviewRequest) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const result = await sourcePreviewService.previewSource(request);
      return result;
    } catch (err: any) {
      const errorMessage = err.response?.data?.detail || err.message || 'Failed to preview source';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const batchPreview = React.useCallback(async (request: BatchPreviewRequest) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const result = await sourcePreviewService.batchPreviewSources(request);
      return result;
    } catch (err: any) {
      const errorMessage = err.response?.data?.detail || err.message || 'Failed to preview sources';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const quickCheck = React.useCallback(async (url: string, type: 'credibility' | 'feasibility', userQuery?: string) => {
    setIsLoading(true);
    setError(null);
    
    try {
      if (type === 'credibility') {
        return await sourcePreviewService.quickCredibilityCheck(url);
      } else {
        return await sourcePreviewService.quickFeasibilityCheck(url, userQuery);
      }
    } catch (err: any) {
      const errorMessage = err.response?.data?.detail || err.message || `Failed to check ${type}`;
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    previewSource,
    batchPreview,
    quickCheck,
    isLoading,
    error,
    validateUrl: sourcePreviewService.validateUrl,
    isLikelyScrapable: sourcePreviewService.isLikelyScrapable,
    generateRecommendations: sourcePreviewService.generateScrapingRecommendations
  };
}

export default sourcePreviewService;
