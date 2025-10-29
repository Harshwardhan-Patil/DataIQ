import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { useWebSocket } from './hooks/useWebSocket'
import { ProtectedRoute } from './components/common/ProtectedRoute'
import { UploadPage } from './pages/Upload/UploadPage'
import { LoginPage } from './pages/Auth/LoginPage'
import { RegisterPage } from './pages/Auth/RegisterPage'
import HomePage from './pages/Home/HomePage'
import ProcessingDashboard from './pages/Dashboard/ProcessingDashboard'
import { DataCleaningPage } from './pages/DataCleaning/DataCleaningPage'
import { AnalysisPage } from './pages/Analysis/AnalysisPage'
import { SourcePreviewPage } from './pages/SourcePreview'
import { FeedbackProvider } from './components/feedback/FeedbackSystem'
import ToastContainer from './components/feedback/ToastContainer'
import Navigation from './components/layout/Navigation'
import ScrapingPage from './pages/Scraping/ScrapingPage'
import { WebSocketStatus } from './components/debug/WebSocketStatus'
import { WebSocketEventMonitor } from './components/debug/WebSocketEventMonitor'
import './App.css'

function App() {
  // Initialize WebSocket connection
  useWebSocket()

  return (
    <Router>
      <FeedbackProvider>
        <ToastContainer />
        {/* <WebSocketStatus /> */}
        {/* <WebSocketEventMonitor /> */}
        <div className="min-h-screen bg-gray-50">
          <Navigation />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/upload" element={<ProtectedRoute><UploadPage /></ProtectedRoute>} />
            <Route path="/scraping" element={<ProtectedRoute><ScrapingPage /></ProtectedRoute>} />
            <Route path="/source-preview" element={<ProtectedRoute><SourcePreviewPage /></ProtectedRoute>} />
            <Route path="/dashboard" element={<ProtectedRoute><ProcessingDashboard /></ProtectedRoute>} />
            <Route path="/data-cleaning/:datasetId" element={<ProtectedRoute><DataCleaningPage /></ProtectedRoute>} />
            <Route path="/analysis" element={<ProtectedRoute><AnalysisPage /></ProtectedRoute>} />
          </Routes>
        </div>
      </FeedbackProvider>
    </Router>
  )
}

export default App
