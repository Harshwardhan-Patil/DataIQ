import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Upload, 
  Globe, 
  Sparkles, 
  ArrowRight, 
  FileText, 
  Search,
  Lightbulb,
  ChevronRight
} from 'lucide-react';

interface SmartInputRouterProps {
  onRouteSelected: (route: 'upload' | 'scraping' | 'analysis') => void;
  initialInput?: string;
}

interface RouteOption {
  id: 'upload' | 'scraping' | 'analysis';
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  keywords: string[];
  examples: string[];
  confidence?: number;
}

const SmartInputRouter: React.FC<SmartInputRouterProps> = ({ 
  onRouteSelected, 
  initialInput = '' 
}) => {
  const [userInput, setUserInput] = useState(initialInput);
  const [suggestedRoute, setSuggestedRoute] = useState<RouteOption | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [confidence, setConfidence] = useState(0);

  const routeOptions: RouteOption[] = [
    {
      id: 'upload',
      title: 'Upload & Analyze Files',
      description: 'Upload CSV, Excel, or PDF files for immediate analysis and cleaning',
      icon: Upload,
      keywords: [
        'upload', 'file', 'csv', 'excel', 'pdf', 'data', 'dataset', 
        'analyze', 'clean', 'process', 'my data', 'have data'
      ],
      examples: [
        'I have a CSV file to analyze',
        'Upload my Excel spreadsheet',
        'Process my data file',
        'Clean my dataset'
      ]
    },
    {
      id: 'scraping',
      title: 'Collect Web Data',
      description: 'Gather data from websites using natural language requests',
      icon: Globe,
      keywords: [
        'scrape', 'collect', 'gather', 'extract', 'crawl', 'web', 'website',
        'find', 'get data', 'need data', 'prices', 'reviews', 'listings'
      ],
      examples: [
        'Collect hotel prices from booking sites',
        'Get product reviews from Amazon',
        'Find job listings for developers',
        'Scrape news articles about AI'
      ]
    },
    {
      id: 'analysis',
      title: 'Data Analysis',
      description: 'Perform statistical analysis and generate insights from existing data',
      icon: Search,
      keywords: [
        'analyze', 'analysis', 'statistics', 'insights', 'trends', 'patterns',
        'correlations', 'visualize', 'charts', 'reports'
      ],
      examples: [
        'Analyze sales trends',
        'Generate statistical reports',
        'Find correlations in data',
        'Create visualizations'
      ]
    }
  ];

  // Smart route detection based on user input
  useEffect(() => {
    if (!userInput.trim()) {
      setSuggestedRoute(null);
      setShowSuggestions(false);
      setConfidence(0);
      return;
    }

    const input = userInput.toLowerCase();
    const scores = routeOptions.map(option => {
      let score = 0;
      let matchedKeywords = 0;

      // Check for keyword matches
      option.keywords.forEach(keyword => {
        if (input.includes(keyword.toLowerCase())) {
          score += keyword.length; // Longer keywords get higher scores
          matchedKeywords++;
        }
      });

      // Boost score based on number of matched keywords
      if (matchedKeywords > 0) {
        score *= (1 + matchedKeywords * 0.2);
      }

      // Check for phrase similarities with examples
      option.examples.forEach(example => {
        const exampleWords = example.toLowerCase().split(' ');
        const inputWords = input.split(' ');
        const commonWords = exampleWords.filter(word => 
          inputWords.some(inputWord => inputWord.includes(word) || word.includes(inputWord))
        );
        
        if (commonWords.length > 1) {
          score += commonWords.length * 2;
        }
      });

      return { option, score };
    });

    // Find the highest scoring option
    const bestMatch = scores.reduce((best, current) => 
      current.score > best.score ? current : best
    );

    if (bestMatch.score > 0) {
      const maxPossibleScore = bestMatch.option.keywords.length * 10; // Rough estimate
      const calculatedConfidence = Math.min(bestMatch.score / maxPossibleScore, 1);
      
      setSuggestedRoute({
        ...bestMatch.option,
        confidence: calculatedConfidence
      });
      setConfidence(calculatedConfidence);
      setShowSuggestions(true);
    } else {
      setSuggestedRoute(null);
      setShowSuggestions(false);
      setConfidence(0);
    }
  }, [userInput]);

  const handleRouteSelection = (routeId: 'upload' | 'scraping' | 'analysis') => {
    onRouteSelected(routeId);
  };

  const getConfidenceColor = (conf: number) => {
    if (conf >= 0.7) return 'text-green-600 bg-green-100';
    if (conf >= 0.4) return 'text-yellow-600 bg-yellow-100';
    return 'text-red-600 bg-red-100';
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      {/* Input Field */}
      <div className="space-y-2">
        <label htmlFor="smart-input" className="block text-sm font-medium text-gray-700">
          What would you like to do with your data?
        </label>
        <div className="relative">
          <textarea
            id="smart-input"
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            placeholder="Describe what you need... e.g., 'I want to analyze my sales data' or 'Collect product prices from e-commerce sites'"
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
            rows={3}
          />
          <div className="absolute top-3 right-3">
            <Sparkles className="h-5 w-5 text-gray-400" />
          </div>
        </div>
      </div>

      {/* AI Suggestion */}
      <AnimatePresence>
        {showSuggestions && suggestedRoute && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="bg-blue-50 border border-blue-200 rounded-lg p-4"
          >
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 p-2 bg-blue-100 rounded-lg">
                <Lightbulb className="h-5 w-5 text-blue-600" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <h3 className="font-medium text-blue-900">AI Suggestion</h3>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getConfidenceColor(confidence)}`}>
                    {Math.round(confidence * 100)}% match
                  </span>
                </div>
                <p className="text-blue-800 mb-3">
                  Based on your input, I recommend: <strong>{suggestedRoute.title}</strong>
                </p>
                <button
                  onClick={() => handleRouteSelection(suggestedRoute.id)}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <suggestedRoute.icon className="h-4 w-4" />
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Route Options */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <h3 className="text-lg font-semibold text-gray-900">Or choose an option:</h3>
          <div className="flex-1 h-px bg-gray-200"></div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {routeOptions.map((option) => (
            <motion.div
              key={option.id}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className={`relative p-6 border-2 rounded-xl cursor-pointer transition-all ${
                suggestedRoute?.id === option.id
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-200 hover:border-gray-300 bg-white'
              }`}
              onClick={() => handleRouteSelection(option.id)}
            >
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-lg ${
                    suggestedRoute?.id === option.id
                      ? 'bg-blue-100 text-blue-600'
                      : 'bg-gray-100 text-gray-600'
                  }`}>
                    <option.icon className="h-6 w-6" />
                  </div>
                  <h4 className="font-semibold text-gray-900">{option.title}</h4>
                </div>

                <p className="text-sm text-gray-600">{option.description}</p>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                    Examples:
                  </p>
                  <ul className="space-y-1">
                    {option.examples.slice(0, 2).map((example, index) => (
                      <li key={index} className="text-xs text-gray-500 flex items-start gap-1">
                        <ChevronRight className="h-3 w-3 mt-0.5 flex-shrink-0" />
                        {example}
                      </li>
                    ))}
                  </ul>
                </div>

                {suggestedRoute?.id === option.id && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="absolute top-3 right-3"
                  >
                    <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                  </motion.div>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Help Text */}
      <div className="text-center">
        <p className="text-sm text-gray-500">
          Not sure? Describe your needs in the text box above and I'll help you choose the best option.
        </p>
      </div>
    </div>
  );
};

export default SmartInputRouter;
