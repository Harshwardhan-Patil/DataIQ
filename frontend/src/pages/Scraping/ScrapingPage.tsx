import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Loader2, 
  Sparkles, 
  Globe, 
  Target, 
  Clock, 
  AlertTriangle,
  CheckCircle,
  Info
} from 'lucide-react';
import { useScrapingRequest } from '@/hooks/useScrapingRequest';
import { useWebSocket } from '@/hooks/useWebSocket';

interface ScrapingTarget {
  url: string;
  description: string;
  data_points: string[];
  confidence: number;
  estimated_records?: number;
}

interface PromptInterpretation {
  request_type: string;
  intent: string;
  confidence: number;
  parameters: Record<string, any>;
  scraping_targets?: ScrapingTarget[];
  suggested_sources?: string[];
  data_requirements?: Record<string, any>;
  estimated_complexity: string;
  recommendations: string[];
}

const ScrapingPage: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [projectName, setProjectName] = useState('');
  const [interpretation, setInterpretation] = useState<PromptInterpretation | null>(null);
  const [selectedTargets, setSelectedTargets] = useState<ScrapingTarget[]>([]);
  const [isInterpreting, setIsInterpreting] = useState(false);
  const [currentStep, setCurrentStep] = useState<'input' | 'review' | 'running'>('input');

  const { interpretPrompt, startScrapingJob, isLoading } = useScrapingRequest();
  const { isConnected } = useWebSocket();

  const handleInterpretPrompt = async () => {
    if (!prompt.trim()) return;

    setIsInterpreting(true);
    try {
      const result = await interpretPrompt({
        prompt: prompt.trim(),
        context: {
          timestamp: new Date().toISOString(),
          page: 'scraping'
        }
      });

      setInterpretation(result);
      
      // Auto-select high-confidence targets
      if (result.scraping_targets) {
        const highConfidenceTargets = result.scraping_targets.filter(
          target => target.confidence > 0.7
        );
        setSelectedTargets(highConfidenceTargets);
      }

      setCurrentStep('review');
    } catch (error) {
      console.error('Failed to interpret prompt:', error);
    } finally {
      setIsInterpreting(false);
    }
  };

  const handleStartScraping = async () => {
    if (!interpretation || selectedTargets.length === 0) return;

    try {
      const result = await startScrapingJob({
        prompt,
        targets: selectedTargets.map(target => ({
          url: target.url,
          description: target.description,
          data_points: target.data_points,
          confidence: target.confidence
        })),
        parameters: interpretation.parameters,
        project_name: projectName || `Scraping Job ${new Date().toLocaleDateString()}`
      });

      console.log('Scraping job started:', result);
      setCurrentStep('running');
    } catch (error) {
      console.error('Failed to start scraping job:', error);
    }
  };

  const toggleTargetSelection = (target: ScrapingTarget) => {
    setSelectedTargets(prev => {
      const isSelected = prev.some(t => t.url === target.url);
      if (isSelected) {
        return prev.filter(t => t.url !== target.url);
      } else {
        return [...prev, target];
      }
    });
  };

  const getComplexityColor = (complexity: string) => {
    switch (complexity.toLowerCase()) {
      case 'low': return 'bg-green-100 text-green-800';
      case 'medium': return 'bg-yellow-100 text-yellow-800';
      case 'high': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return 'bg-green-100 text-green-800';
    if (confidence >= 0.6) return 'bg-yellow-100 text-yellow-800';
    return 'bg-red-100 text-red-800';
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Globe className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Web Scraping</h1>
              <p className="text-gray-600">Collect data from the web using natural language</p>
            </div>
          </div>

          {/* Connection Status */}
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
            <span className="text-sm text-gray-600">
              {isConnected ? 'Connected for real-time updates' : 'Disconnected'}
            </span>
          </div>
        </div>

        {/* Step 1: Input */}
        {currentStep === 'input' && (
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3 }}
          >
            <Card className="mb-6">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-purple-600" />
                  Describe Your Data Needs
                </CardTitle>
                <CardDescription>
                  Tell us what data you need in plain English. Our AI will understand and suggest the best sources.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="prompt">What data do you need?</Label>
                  <Textarea
                    id="prompt"
                    placeholder="e.g., I need hotel prices in Mumbai for the last week, or collect product reviews for iPhone 15 from e-commerce sites"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    className="min-h-[120px] resize-none"
                  />
                  <p className="text-sm text-gray-500">
                    Be specific about what data you need, time ranges, and any particular sources you prefer.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="project-name">Project Name (Optional)</Label>
                  <Input
                    id="project-name"
                    placeholder="My Data Collection Project"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                  />
                </div>

                <Button 
                  onClick={handleInterpretPrompt}
                  disabled={!prompt.trim() || isInterpreting}
                  className="w-full"
                  size="lg"
                >
                  {isInterpreting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Analyzing Request...
                    </>
                  ) : (
                    <>
                      <Sparkles className="mr-2 h-4 w-4" />
                      Analyze & Find Sources
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>

            {/* Examples */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Example Requests</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    "Collect product prices from Amazon for laptops under $1000",
                    "Get job listings for software engineers in San Francisco",
                    "Scrape news articles about AI from tech websites",
                    "Find restaurant reviews and ratings in New York"
                  ].map((example, index) => (
                    <motion.div
                      key={index}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      <Card 
                        className="cursor-pointer hover:bg-gray-50 transition-colors"
                        onClick={() => setPrompt(example)}
                      >
                        <CardContent className="p-4">
                          <p className="text-sm text-gray-700">{example}</p>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Step 2: Review */}
        {currentStep === 'review' && interpretation && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3 }}
            className="space-y-6"
          >
            {/* Interpretation Summary */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  Request Analysis
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <Label className="text-sm font-medium text-gray-500">Request Type</Label>
                    <p className="font-semibold capitalize">{interpretation.request_type.replace('_', ' ')}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-gray-500">Confidence</Label>
                    <div className="flex items-center gap-2">
                      <Badge className={getConfidenceColor(interpretation.confidence)}>
                        {Math.round(interpretation.confidence * 100)}%
                      </Badge>
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-gray-500">Complexity</Label>
                    <Badge className={getComplexityColor(interpretation.estimated_complexity)}>
                      {interpretation.estimated_complexity}
                    </Badge>
                  </div>
                </div>

                <div>
                  <Label className="text-sm font-medium text-gray-500">Interpreted Intent</Label>
                  <p className="text-gray-900">{interpretation.intent}</p>
                </div>

                {interpretation.recommendations.length > 0 && (
                  <Alert>
                    <Info className="h-4 w-4" />
                    <AlertDescription>
                      <ul className="list-disc list-inside space-y-1">
                        {interpretation.recommendations.map((rec, index) => (
                          <li key={index} className="text-sm">{rec}</li>
                        ))}
                      </ul>
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>
            </Card>

            {/* Scraping Targets */}
            {interpretation.scraping_targets && interpretation.scraping_targets.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="h-5 w-5 text-blue-600" />
                    Suggested Sources
                  </CardTitle>
                  <CardDescription>
                    Select the sources you want to scrape. Higher confidence scores indicate better matches.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {interpretation.scraping_targets.map((target, index) => (
                      <motion.div
                        key={index}
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.99 }}
                      >
                        <Card 
                          className={`cursor-pointer transition-all ${
                            selectedTargets.some(t => t.url === target.url)
                              ? 'ring-2 ring-blue-500 bg-blue-50'
                              : 'hover:bg-gray-50'
                          }`}
                          onClick={() => toggleTargetSelection(target)}
                        >
                          <CardContent className="p-4">
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                  <h4 className="font-medium text-gray-900">{target.url}</h4>
                                  <Badge className={getConfidenceColor(target.confidence)}>
                                    {Math.round(target.confidence * 100)}%
                                  </Badge>
                                </div>
                                <p className="text-sm text-gray-600 mb-2">{target.description}</p>
                                <div className="flex flex-wrap gap-1">
                                  {target.data_points.map((point, idx) => (
                                    <Badge key={idx} variant="outline" className="text-xs">
                                      {point}
                                    </Badge>
                                  ))}
                                </div>
                                {target.estimated_records && (
                                  <p className="text-xs text-gray-500 mt-2">
                                    Est. {target.estimated_records.toLocaleString()} records
                                  </p>
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Action Buttons */}
            <div className="flex gap-4">
              <Button
                variant="outline"
                onClick={() => {
                  setCurrentStep('input');
                  setInterpretation(null);
                  setSelectedTargets([]);
                }}
              >
                Back to Edit
              </Button>
              <Button
                onClick={handleStartScraping}
                disabled={selectedTargets.length === 0 || isLoading}
                className="flex-1"
                size="lg"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Starting Scraping...
                  </>
                ) : (
                  <>
                    <Clock className="mr-2 h-4 w-4" />
                    Start Scraping ({selectedTargets.length} sources)
                  </>
                )}
              </Button>
            </div>
          </motion.div>
        )}

        {/* Step 3: Running */}
        {currentStep === 'running' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                  Scraping in Progress
                </CardTitle>
                <CardDescription>
                  Your scraping job is running. You'll receive real-time updates here.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertDescription>
                    Scraping job has been started successfully. You can monitor progress in real-time 
                    or navigate to other pages - you'll receive notifications when it's complete.
                  </AlertDescription>
                </Alert>
                
                <div className="mt-6">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setCurrentStep('input');
                      setInterpretation(null);
                      setSelectedTargets([]);
                      setPrompt('');
                      setProjectName('');
                    }}
                  >
                    Start New Request
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
};

export default ScrapingPage;
