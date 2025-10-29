import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Search,
    Plus,
    Globe,
    AlertTriangle,
    CheckCircle,
    Loader2,
    X,
    Eye,
    Download,
    BarChart3,
    Shield,
    Zap
} from 'lucide-react';
import { SourcePreview, type SourcePreviewData } from '../../components/SourcePreview/SourcePreview';
import { 
    useSourcePreview, 
    type BatchPreviewResponse, 
    type QuickCredibilityResponse, 
    type QuickFeasibilityResponse 
} from '../../services/sourcePreview';
import { useFeedback } from '../../components/feedback/FeedbackSystem';
import { useErrorTracking } from '../../services/errorTracking';

interface UrlInput {
    id: string;
    url: string;
    status: 'pending' | 'loading' | 'success' | 'error';
    error?: string;
}

export function SourcePreviewPage() {
    const [urls, setUrls] = useState<UrlInput[]>([{ id: '1', url: '', status: 'pending' }]);
    const [userQuery, setUserQuery] = useState('');
    const [previewResults, setPreviewResults] = useState<SourcePreviewData[]>([]);
    const [batchSummary, setBatchSummary] = useState<BatchPreviewResponse['summary'] | null>(null);
    const [selectedPreview, setSelectedPreview] = useState<SourcePreviewData | null>(null);
    const [viewMode, setViewMode] = useState<'grid' | 'list' | 'detailed'>('grid');

    const {
        previewSource,
        batchPreview,
        quickCheck,
        isLoading,
        error,
        validateUrl,
        isLikelyScrapable,
        generateRecommendations
    } = useSourcePreview();

    const { showSuccess, showError, showWarning, showInfo } = useFeedback();
    const { captureUserAction } = useErrorTracking();

    const addUrlInput = useCallback(() => {
        const newId = Date.now().toString();
        setUrls(prev => [...prev, { id: newId, url: '', status: 'pending' }]);
        captureUserAction('add_url_input');
    }, [captureUserAction]);

    const removeUrlInput = useCallback((id: string) => {
        setUrls(prev => prev.filter(u => u.id !== id));
        captureUserAction('remove_url_input');
    }, [captureUserAction]);

    const updateUrl = useCallback((id: string, url: string) => {
        setUrls(prev => prev.map(u => u.id === id ? { ...u, url, status: 'pending' as const } : u));
    }, []);

    const validateUrls = useCallback(() => {
        const validUrls: string[] = [];
        const errors: string[] = [];

        urls.forEach(urlInput => {
            if (!urlInput.url.trim()) return;

            const validation = validateUrl(urlInput.url);
            if (validation.isValid && validation.normalizedUrl) {
                validUrls.push(validation.normalizedUrl);
            } else {
                errors.push(`${urlInput.url}: ${validation.error}`);
            }
        });

        if (errors.length > 0) {
            showError('Invalid URLs', errors.join('\n'));
            return null;
        }

        if (validUrls.length === 0) {
            showWarning('No URLs', 'Please enter at least one valid URL to preview');
            return null;
        }

        return validUrls;
    }, [urls, validateUrl, showError, showWarning]);

    const handlePreviewSources = useCallback(async () => {
        const validUrls = validateUrls();
        if (!validUrls) return;

        captureUserAction('start_source_preview', {
            urlCount: validUrls.length,
            hasQuery: !!userQuery.trim()
        });

        try {
            // Update URL statuses to loading
            setUrls(prev => prev.map(u =>
                validUrls.includes(u.url) || validUrls.some(vu => vu.includes(u.url))
                    ? { ...u, status: 'loading' as const }
                    : u
            ));

            if (validUrls.length === 1) {
                // Single URL preview
                const result = await previewSource({
                    url: validUrls[0],
                    user_query: userQuery.trim(),
                    include_content: true,
                    include_tables: true
                });

                setPreviewResults([result]);
                setUrls(prev => prev.map(u => ({ ...u, status: 'success' as const })));
                showSuccess('Preview Complete', `Successfully analyzed ${result.title}`);
            } else {
                // Batch preview
                const result = await batchPreview({
                    urls: validUrls,
                    user_query: userQuery.trim(),
                    max_concurrent: 3
                });

                setPreviewResults(result.results);
                setBatchSummary(result.summary);

                // Update URL statuses
                setUrls(prev => prev.map(u => {
                    const failed = result.failed_urls.find(f => f.url.includes(u.url));
                    if (failed) {
                        return { ...u, status: 'error' as const, error: failed.error };
                    }
                    return { ...u, status: 'success' as const };
                }));

                showSuccess(
                    'Batch Preview Complete',
                    `Analyzed ${result.summary.successful_previews}/${result.summary.total_urls} sources`
                );

                if (result.failed_urls.length > 0) {
                    showWarning(
                        'Some Sources Failed',
                        `${result.failed_urls.length} sources could not be analyzed`
                    );
                }
            }
        } catch (err: any) {
            setUrls(prev => prev.map(u => ({ ...u, status: 'error' as const, error: err.message })));
            showError('Preview Failed', err.message);
        }
    }, [
        validateUrls,
        userQuery,
        previewSource,
        batchPreview,
        captureUserAction,
        showSuccess,
        showError,
        showWarning
    ]);

    const handleQuickCheck = useCallback(async (url: string, type: 'credibility' | 'feasibility') => {
        try {
            const result = await quickCheck(url, type, userQuery);

            if (type === 'credibility') {
                // Type assertion since we know the type based on the 'type' parameter
                const credibilityResult = result as QuickCredibilityResponse;
                showInfo(
                    `Credibility: ${credibilityResult.credibility_score}%`,
                    `Quick assessment for ${url}`
                );
            } else {
                // Type assertion for feasibility result
                const feasibilityResult = result as QuickFeasibilityResponse;
                showInfo(
                    `Feasibility: ${feasibilityResult.overall_score}%`,
                    `Success rate estimate: ${feasibilityResult.success_rate_estimate}%`
                );
            }
        } catch (err: any) {
            showError(`${type} Check Failed`, err.message);
        }
    }, [quickCheck, userQuery, showInfo, showError]);

    const handleStartScraping = useCallback((url: string) => {
        captureUserAction('start_scraping_from_preview', { url });
        // TODO: Integrate with scraping service
        showInfo('Scraping Started', `Scraping job initiated for ${url}`);
    }, [captureUserAction, showInfo]);

    const clearResults = useCallback(() => {
        setPreviewResults([]);
        setBatchSummary(null);
        setSelectedPreview(null);
        setUrls([{ id: '1', url: '', status: 'pending' }]);
        captureUserAction('clear_preview_results');
    }, [captureUserAction]);

    return (
        <div className="container mx-auto px-4 py-8 max-w-7xl">
            {/* Header */}
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900 mb-2">Source Preview & Assessment</h1>
                <p className="text-gray-600">
                    Analyze web sources for credibility, data availability, and scraping feasibility before collecting data.
                </p>
            </div>

            {/* Input Section */}
            <div className="bg-white rounded-lg border shadow-sm p-6 mb-8">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">URLs to Analyze</h2>

                {/* User Query */}
                <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        Data Collection Context (Optional)
                    </label>
                    <textarea
                        value={userQuery}
                        onChange={(e) => setUserQuery(e.target.value)}
                        placeholder="Describe what kind of data you're looking for to get more relevant analysis..."
                        className="w-full p-3 border border-gray-300 rounded-lg resize-none"
                        rows={2}
                    />
                </div>

                {/* URL Inputs */}
                <div className="space-y-3 mb-4">
                    {urls.map((urlInput, index) => (
                        <div key={urlInput.id} className="flex items-center gap-3">
                            <div className="flex-1 relative">
                                <input
                                    type="url"
                                    value={urlInput.url}
                                    onChange={(e) => updateUrl(urlInput.id, e.target.value)}
                                    placeholder={`Enter URL ${index + 1}...`}
                                    className={`w-full p-3 border rounded-lg pr-12 ${urlInput.status === 'error'
                                            ? 'border-red-300 bg-red-50'
                                            : urlInput.status === 'success'
                                                ? 'border-green-300 bg-green-50'
                                                : 'border-gray-300'
                                        }`}
                                    disabled={isLoading}
                                />

                                {/* Status Icon */}
                                <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                                    {urlInput.status === 'loading' && (
                                        <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
                                    )}
                                    {urlInput.status === 'success' && (
                                        <CheckCircle className="w-5 h-5 text-green-600" />
                                    )}
                                    {urlInput.status === 'error' && (
                                        <AlertTriangle className="w-5 h-5 text-red-600" />
                                    )}
                                </div>
                            </div>

                            {/* Quick Check Buttons */}
                            {urlInput.url && urlInput.status === 'pending' && (
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => handleQuickCheck(urlInput.url, 'credibility')}
                                        className="p-2 text-gray-400 hover:text-blue-600 rounded-lg hover:bg-blue-50"
                                        title="Quick Credibility Check"
                                        disabled={isLoading}
                                    >
                                        <Shield className="w-4 h-4" />
                                    </button>
                                    <button
                                        onClick={() => handleQuickCheck(urlInput.url, 'feasibility')}
                                        className="p-2 text-gray-400 hover:text-green-600 rounded-lg hover:bg-green-50"
                                        title="Quick Feasibility Check"
                                        disabled={isLoading}
                                    >
                                        <Zap className="w-4 h-4" />
                                    </button>
                                </div>
                            )}

                            {/* Remove Button */}
                            {urls.length > 1 && (
                                <button
                                    onClick={() => removeUrlInput(urlInput.id)}
                                    className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                                    disabled={isLoading}
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    ))}
                </div>

                {/* Error Messages */}
                {urls.some(u => u.error) && (
                    <div className="mb-4 space-y-2">
                        {urls.filter(u => u.error).map(urlInput => (
                            <div key={urlInput.id} className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                                <AlertTriangle className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
                                <div>
                                    <p className="font-medium text-red-900">{urlInput.url}</p>
                                    <p className="text-sm text-red-700">{urlInput.error}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Action Buttons */}
                <div className="flex items-center gap-3">
                    <button
                        onClick={addUrlInput}
                        className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                        disabled={isLoading || urls.length >= 10}
                    >
                        <Plus className="w-4 h-4" />
                        Add URL
                    </button>

                    <button
                        onClick={handlePreviewSources}
                        className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                        disabled={isLoading || urls.every(u => !u.url.trim())}
                    >
                        {isLoading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                            <Search className="w-4 h-4" />
                        )}
                        {isLoading ? 'Analyzing...' : 'Analyze Sources'}
                    </button>

                    {previewResults.length > 0 && (
                        <button
                            onClick={clearResults}
                            className="px-4 py-2 text-gray-600 hover:text-gray-900 transition-colors"
                        >
                            Clear Results
                        </button>
                    )}
                </div>
            </div>

            {/* Batch Summary */}
            {batchSummary && (
                <div className="bg-white rounded-lg border shadow-sm p-6 mb-8">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Analysis Summary</h3>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                        <div className="text-center">
                            <p className="text-2xl font-bold text-blue-600">{batchSummary.successful_previews}</p>
                            <p className="text-sm text-gray-600">Sources Analyzed</p>
                        </div>
                        <div className="text-center">
                            <p className="text-2xl font-bold text-green-600">{batchSummary.average_credibility}%</p>
                            <p className="text-sm text-gray-600">Avg Credibility</p>
                        </div>
                        <div className="text-center">
                            <p className="text-2xl font-bold text-purple-600">{batchSummary.total_data_tables}</p>
                            <p className="text-sm text-gray-600">Data Tables Found</p>
                        </div>
                        <div className="text-center">
                            <p className="text-2xl font-bold text-yellow-600">{batchSummary.sources_with_warnings}</p>
                            <p className="text-sm text-gray-600">Sources with Warnings</p>
                        </div>
                    </div>

                    {batchSummary.best_credibility_source && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                                <h4 className="font-medium text-green-900 mb-1">Most Credible Source</h4>
                                <p className="text-sm text-green-700 truncate">{batchSummary.best_credibility_source.url}</p>
                                <p className="text-lg font-bold text-green-600">{batchSummary.best_credibility_source.score}% credibility</p>
                            </div>

                            {batchSummary.best_feasibility_source && (
                                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                                    <h4 className="font-medium text-blue-900 mb-1">Most Feasible Source</h4>
                                    <p className="text-sm text-blue-700 truncate">{batchSummary.best_feasibility_source.url}</p>
                                    <p className="text-lg font-bold text-blue-600">{batchSummary.best_feasibility_source.score}% feasible</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* View Mode Selector */}
            {previewResults.length > 0 && (
                <div className="flex items-center justify-between mb-6">
                    <h3 className="text-xl font-semibold text-gray-900">
                        Preview Results ({previewResults.length})
                    </h3>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setViewMode('grid')}
                            className={`px-3 py-1 rounded text-sm ${viewMode === 'grid'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                                }`}
                        >
                            Grid
                        </button>
                        <button
                            onClick={() => setViewMode('list')}
                            className={`px-3 py-1 rounded text-sm ${viewMode === 'list'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                                }`}
                        >
                            List
                        </button>
                        <button
                            onClick={() => setViewMode('detailed')}
                            className={`px-3 py-1 rounded text-sm ${viewMode === 'detailed'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                                }`}
                        >
                            Detailed
                        </button>
                    </div>
                </div>
            )}

            {/* Results */}
            <AnimatePresence>
                {previewResults.length > 0 && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="space-y-6"
                    >
                        {viewMode === 'grid' && (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {previewResults.map((result, index) => (
                                    <motion.div
                                        key={result.url}
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: index * 0.1 }}
                                    >
                                        <SourcePreview
                                            data={result}
                                            compact={true}
                                            onStartScraping={handleStartScraping}
                                            onViewSource={() => setSelectedPreview(result)}
                                        />
                                    </motion.div>
                                ))}
                            </div>
                        )}

                        {viewMode === 'list' && (
                            <div className="space-y-4">
                                {previewResults.map((result, index) => (
                                    <motion.div
                                        key={result.url}
                                        initial={{ opacity: 0, x: -20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: index * 0.1 }}
                                    >
                                        <SourcePreview
                                            data={result}
                                            compact={true}
                                            onStartScraping={handleStartScraping}
                                            onViewSource={() => setSelectedPreview(result)}
                                        />
                                    </motion.div>
                                ))}
                            </div>
                        )}

                        {viewMode === 'detailed' && (
                            <div className="space-y-8">
                                {previewResults.map((result, index) => (
                                    <motion.div
                                        key={result.url}
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: index * 0.2 }}
                                    >
                                        <SourcePreview
                                            data={result}
                                            compact={false}
                                            onStartScraping={handleStartScraping}
                                        />
                                    </motion.div>
                                ))}
                            </div>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Detailed View Modal */}
            {selectedPreview && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-lg max-w-6xl w-full max-h-[90vh] overflow-y-auto">
                        <div className="sticky top-0 bg-white border-b p-4 flex items-center justify-between">
                            <h3 className="text-lg font-semibold">Detailed Preview</h3>
                            <button
                                onClick={() => setSelectedPreview(null)}
                                className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-6">
                            <SourcePreview
                                data={selectedPreview}
                                compact={false}
                                onStartScraping={handleStartScraping}
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
