# Project Structure - AI-Powered Data Collection, Cleaning & Statistical Analysis Platform

## Introduction

This document defines the complete repository structure for the AI-powered data analysis platform that provides dual-path data input (file upload + web scraping), real-time processing with WebSocket updates, comprehensive data cleaning, statistical analysis, and Power BI integration.

### Assumptions
- Monorepo structure with separate frontend/backend applications
- Docker-based development and deployment
- React + Vite frontend with TypeScript
- FastAPI backend with Python 3.11+
- MongoDB primary database with Redis for caching/tasks
- Celery for async task processing
- WebSocket real-time communication
- OpenAI GPT API for AI features
- Scrapy + Selenium for web scraping

## Repository Structure Overview

```
ai-data-platform/
├── README.md                           # Project overview and quick start guide
├── LICENSE                             # Project license file
├── .gitignore                          # Git ignore rules for all environments
├── .github/                            # GitHub workflow templates and settings
│   ├── workflows/                      # CI/CD pipeline definitions
│   ├── PULL_REQUEST_TEMPLATE.md        # PR template for standardized reviews
│   └── CODEOWNERS                      # Code ownership and review assignments
├── docs/                               # Project documentation
│   ├── README.md                       # Documentation index and navigation
│   ├── PRD.md                          # Product Requirements Document
│   ├── implementation.md               # Implementation plan and stages
│   ├── project_structure.md            # This file - repository structure guide
│   ├── UI_UX_doc.md                    # UI/UX specifications and design system
│   ├── API.md                          # API documentation and examples
│   └── deployment.md                   # Deployment guides and infrastructure setup
├── frontend/                           # React + Vite application
├── backend/                            # FastAPI Python application
├── infra/                              # Infrastructure as code and configurations
├── scripts/                            # Development and deployment automation scripts
├── tests/                              # End-to-end and integration tests
├── docker-compose.yml                  # Local development environment orchestration
├── docker-compose.prod.yml             # Production environment orchestration
├── .env.example                        # Environment variables template
└── Makefile                            # Common development commands and shortcuts
```

## Frontend Structure (`/frontend/`)

```
frontend/
├── public/                             # Static assets served directly
│   ├── favicon.ico                     # Application favicon
│   ├── manifest.json                   # PWA manifest configuration
│   └── images/                         # Static images and icons
├── src/                                # Source code directory
│   ├── main.tsx                        # Application entry point and providers
│   ├── App.tsx                         # Root application component
│   ├── vite-env.d.ts                   # Vite TypeScript definitions
│   ├── components/                     # Reusable UI components
│   │   ├── ui/                         # Shadcn/ui base components
│   │   ├── layout/                     # Layout components (Header, Sidebar, Footer)
│   │   ├── forms/                      # Form components and validation
│   │   ├── charts/                     # Plotly.js chart wrapper components
│   │   ├── upload/                     # File upload and drag-drop components
│   │   ├── dashboard/                  # Dashboard and metrics components
│   │   └── common/                     # Common utility components
│   ├── pages/                          # Page-level components and routing
│   │   ├── Home/                       # Landing page and main navigation
│   │   ├── Upload/                     # File upload workflow pages
│   │   ├── Scraping/                   # Web scraping request pages
│   │   ├── Analysis/                   # Data analysis and results pages
│   │   ├── Dashboard/                  # Live processing dashboard pages
│   │   ├── Export/                     # Export and Power BI integration pages
│   │   └── Auth/                       # Authentication pages (login, register)
│   ├── hooks/                          # Custom React hooks
│   │   ├── useWebSocket.ts             # WebSocket connection and real-time updates
│   │   ├── useFileUpload.ts            # File upload state and progress management
│   │   ├── useDataProcessing.ts        # Data processing state and operations
│   │   ├── useAuth.ts                  # Authentication state and operations
│   │   └── useLocalStorage.ts          # Local storage utility hook
│   ├── services/                       # API communication and external services
│   │   ├── api.ts                      # Base API client configuration
│   │   ├── auth.ts                     # Authentication API calls
│   │   ├── upload.ts                   # File upload API integration
│   │   ├── processing.ts               # Data processing API calls
│   │   ├── scraping.ts                 # Web scraping API integration
│   │   ├── analysis.ts                 # Statistical analysis API calls
│   │   └── websocket.ts                # WebSocket connection management
│   ├── store/                          # Global state management (Zustand/Context)
│   │   ├── authStore.ts                # Authentication state store
│   │   ├── processingStore.ts          # Data processing state store
│   │   ├── websocketStore.ts           # WebSocket connection state store
│   │   └── index.ts                    # Store configuration and exports
│   ├── types/                          # TypeScript type definitions
│   │   ├── api.ts                      # API response and request types
│   │   ├── auth.ts                     # Authentication related types
│   │   ├── data.ts                     # Data processing and analysis types
│   │   ├── websocket.ts                # WebSocket message types
│   │   └── index.ts                    # Type exports and common types
│   ├── utils/                          # Utility functions and helpers
│   │   ├── constants.ts                # Application constants and configuration
│   │   ├── validation.ts               # Form validation schemas and rules
│   │   ├── formatting.ts               # Data formatting and display utilities
│   │   ├── file.ts                     # File processing and validation utilities
│   │   └── api.ts                      # API utility functions and interceptors
│   └── styles/                         # Global styles and Tailwind configuration
│       ├── globals.css                 # Global CSS and Tailwind imports
│       ├── components.css              # Component-specific CSS overrides
│       └── variables.css               # CSS custom properties and theme variables
├── tests/                              # Frontend test files
│   ├── setup.ts                        # Test environment setup and configuration
│   ├── components/                     # Component unit tests
│   ├── pages/                          # Page integration tests
│   ├── hooks/                          # Custom hook tests
│   └── utils/                          # Utility function tests
├── .storybook/                         # Storybook configuration for component development
│   ├── main.ts                         # Storybook main configuration
│   ├── preview.ts                      # Global story configuration and decorators
│   └── manager.ts                      # Storybook manager configuration
├── stories/                            # Storybook stories for components
├── package.json                        # NPM dependencies and scripts
├── package-lock.json                   # Locked dependency versions
├── tsconfig.json                       # TypeScript configuration
├── tsconfig.node.json                  # TypeScript configuration for build tools
├── vite.config.ts                      # Vite build configuration
├── tailwind.config.js                  # Tailwind CSS configuration
├── postcss.config.js                   # PostCSS configuration
├── eslint.config.js                    # ESLint code quality rules
├── prettier.config.js                  # Prettier code formatting rules
├── vitest.config.ts                    # Vitest testing configuration
└── Dockerfile                          # Frontend production Docker image
```

## Backend Structure (`/backend/`)

```
backend/
├── app/                                # Main application directory
│   ├── __init__.py                     # Package initialization
│   ├── main.py                         # FastAPI application factory and startup
│   ├── config.py                       # Configuration management and settings
│   ├── dependencies.py                 # Dependency injection and shared dependencies
│   ├── database.py                     # Database connection and configuration
│   ├── api/                            # API route definitions
│   │   ├── __init__.py                 # API package initialization
│   │   ├── deps.py                     # API-specific dependencies
│   │   ├── endpoints/                  # API endpoint controllers
│   │   │   ├── __init__.py             # Endpoints package initialization
│   │   │   ├── auth.py                 # Authentication endpoints
│   │   │   ├── upload.py               # File upload endpoints
│   │   │   ├── processing.py           # Data processing endpoints
│   │   │   ├── scraping.py             # Web scraping endpoints
│   │   │   ├── analysis.py             # Statistical analysis endpoints
│   │   │   ├── export.py               # Export and Power BI endpoints
│   │   │   ├── websocket.py            # WebSocket connection endpoints
│   │   │   └── health.py               # Health check and status endpoints
│   │   └── api.py                      # API router configuration and mounting
│   ├── core/                           # Core business logic and services
│   │   ├── __init__.py                 # Core package initialization
│   │   ├── auth.py                     # Authentication service and JWT handling
│   │   ├── security.py                 # Security utilities and password hashing
│   │   ├── config.py                   # Core configuration and constants
│   │   ├── logging.py                  # Logging configuration and utilities
│   │   └── exceptions.py               # Custom exception definitions
│   ├── services/                       # Business logic services
│   │   ├── __init__.py                 # Services package initialization
│   │   ├── file_processing.py          # File upload and validation service
│   │   ├── data_cleaning.py            # Data cleaning pipeline service
│   │   ├── statistical_analysis.py     # Statistical analysis engine service
│   │   ├── web_scraping.py             # Web scraping orchestration service
│   │   ├── ai_integration.py           # OpenAI API integration service
│   │   ├── websocket_manager.py        # WebSocket connection management service
│   │   ├── export_service.py           # Data export and Power BI service
│   │   └── notification_service.py     # Real-time notification service
│   ├── models/                         # Database models and schemas
│   │   ├── __init__.py                 # Models package initialization
│   │   ├── base.py                     # Base model class with common fields
│   │   ├── user.py                     # User model and authentication schema
│   │   ├── project.py                  # Project model and organization schema
│   │   ├── dataset.py                  # Dataset model and metadata schema
│   │   ├── analysis.py                 # Analysis results and configuration schema
│   │   ├── scraping_job.py             # Web scraping job and status schema
│   │   └── export.py                   # Export configuration and history schema
│   ├── schemas/                        # Pydantic request/response schemas
│   │   ├── __init__.py                 # Schemas package initialization
│   │   ├── auth.py                     # Authentication request/response schemas
│   │   ├── upload.py                   # File upload request/response schemas
│   │   ├── processing.py               # Data processing request/response schemas
│   │   ├── scraping.py                 # Web scraping request/response schemas
│   │   ├── analysis.py                 # Analysis request/response schemas
│   │   ├── export.py                   # Export request/response schemas
│   │   └── websocket.py                # WebSocket message schemas
│   ├── tasks/                          # Celery background tasks
│   │   ├── __init__.py                 # Tasks package initialization
│   │   ├── celery_app.py               # Celery application configuration
│   │   ├── file_processing.py          # File processing background tasks
│   │   ├── data_cleaning.py            # Data cleaning background tasks
│   │   ├── web_scraping.py             # Web scraping background tasks
│   │   ├── analysis.py                 # Statistical analysis background tasks
│   │   └── notifications.py            # Notification and WebSocket tasks
│   ├── utils/                          # Utility functions and helpers
│   │   ├── __init__.py                 # Utils package initialization
│   │   ├── file_utils.py               # File processing and validation utilities
│   │   ├── data_utils.py               # Data manipulation and validation utilities
│   │   ├── scraping_utils.py           # Web scraping utility functions
│   │   ├── analysis_utils.py           # Statistical analysis utility functions
│   │   ├── export_utils.py             # Export formatting and generation utilities
│   │   └── validation.py               # Data validation and sanitization utilities
│   └── middleware/                     # FastAPI middleware components
│       ├── __init__.py                 # Middleware package initialization
│       ├── cors.py                     # CORS configuration and handling
│       ├── auth.py                     # Authentication middleware
│       ├── logging.py                  # Request logging middleware
│       ├── error_handler.py            # Global error handling middleware
│       └── rate_limiting.py            # Rate limiting and throttling middleware
├── tests/                              # Backend test files
│   ├── __init__.py                     # Tests package initialization
│   ├── conftest.py                     # Pytest configuration and fixtures
│   ├── test_auth.py                    # Authentication endpoint tests
│   ├── test_upload.py                  # File upload functionality tests
│   ├── test_processing.py              # Data processing pipeline tests
│   ├── test_scraping.py                # Web scraping functionality tests
│   ├── test_analysis.py                # Statistical analysis tests
│   ├── test_websocket.py               # WebSocket communication tests
│   └── test_utils.py                   # Utility function tests
├── migrations/                         # Database migration files (if using SQL)
│   ├── __init__.py                     # Migrations package initialization
│   └── versions/                       # Migration version files
├── requirements.txt                    # Python dependencies
├── requirements-dev.txt                # Development dependencies
├── pyproject.toml                      # Python project configuration
├── pytest.ini                         # Pytest configuration
├── .env.example                        # Environment variables template
├── alembic.ini                         # Database migration configuration (if using SQL)
└── Dockerfile                          # Backend production Docker image
```

## Infrastructure Structure (`/infra/`)

```
infra/
├── docker/                             # Docker configurations
│   ├── frontend/                       # Frontend Docker configurations
│   │   ├── Dockerfile                  # Production frontend image
│   │   └── Dockerfile.dev              # Development frontend image
│   ├── backend/                        # Backend Docker configurations
│   │   ├── Dockerfile                  # Production backend image
│   │   └── Dockerfile.dev              # Development backend image
│   └── nginx/                          # Nginx reverse proxy configuration
│       ├── nginx.conf                  # Production nginx configuration
│       └── nginx.dev.conf              # Development nginx configuration
├── k8s/                                # Kubernetes manifests
│   ├── namespace.yaml                  # Kubernetes namespace definition
│   ├── configmap.yaml                  # Configuration management
│   ├── secrets.yaml                    # Secrets management template
│   ├── frontend/                       # Frontend Kubernetes resources
│   │   ├── deployment.yaml             # Frontend deployment configuration
│   │   ├── service.yaml                # Frontend service definition
│   │   └── ingress.yaml                # Frontend ingress configuration
│   ├── backend/                        # Backend Kubernetes resources
│   │   ├── deployment.yaml             # Backend deployment configuration
│   │   ├── service.yaml                # Backend service definition
│   │   └── hpa.yaml                    # Horizontal pod autoscaler
│   ├── database/                       # Database Kubernetes resources
│   │   ├── mongodb-deployment.yaml     # MongoDB deployment
│   │   ├── mongodb-service.yaml        # MongoDB service
│   │   ├── redis-deployment.yaml       # Redis deployment
│   │   └── redis-service.yaml          # Redis service
│   └── monitoring/                     # Monitoring and observability
│       ├── prometheus.yaml             # Prometheus monitoring setup
│       └── grafana.yaml                # Grafana dashboard configuration
├── helm/                               # Helm charts for Kubernetes deployment
│   └── ai-data-platform/               # Main application Helm chart
│       ├── Chart.yaml                  # Helm chart metadata
│       ├── values.yaml                 # Default configuration values
│       ├── values-dev.yaml             # Development environment values
│       ├── values-prod.yaml            # Production environment values
│       └── templates/                  # Kubernetes template files
├── terraform/                          # Infrastructure as Code
│   ├── main.tf                         # Main Terraform configuration
│   ├── variables.tf                    # Terraform variables definition
│   ├── outputs.tf                      # Terraform outputs definition
│   ├── providers.tf                    # Cloud provider configurations
│   ├── modules/                        # Reusable Terraform modules
│   │   ├── vpc/                        # VPC and networking module
│   │   ├── eks/                        # EKS cluster module
│   │   └── rds/                        # Database module
│   └── environments/                   # Environment-specific configurations
│       ├── dev/                        # Development environment
│       ├── staging/                    # Staging environment
│       └── prod/                       # Production environment
└── monitoring/                         # Monitoring and alerting configurations
    ├── prometheus/                     # Prometheus configuration files
    ├── grafana/                        # Grafana dashboards and datasources
    └── alertmanager/                   # Alert manager configuration
```

## Documentation Structure (`/docs/`)

```
docs/
├── README.md                           # Documentation index and navigation guide
├── PRD.md                              # Product Requirements Document (from upload)
├── implementation.md                   # Implementation plan and development stages (from upload)
├── project_structure.md               # This file - repository structure documentation
├── UI_UX_doc.md                       # UI/UX specifications and design system guide
├── API.md                              # API documentation with endpoint specifications
├── deployment.md                       # Deployment guides and infrastructure setup
├── architecture/                       # System architecture documentation
│   ├── system_design.md                # High-level system architecture overview
│   ├── database_schema.md              # Database design and relationships
│   ├── api_design.md                   # API architecture and design patterns
│   └── websocket_flow.md               # WebSocket communication flow documentation
├── development/                        # Development guides and standards
│   ├── setup.md                        # Local development environment setup
│   ├── coding_standards.md             # Code style and best practices
│   ├── testing_guide.md                # Testing strategies and guidelines
│   └── contributing.md                 # Contribution guidelines and workflow
├── user_guides/                        # End-user documentation
│   ├── getting_started.md              # User onboarding and basic usage
│   ├── file_upload_guide.md            # File upload workflow documentation
│   ├── web_scraping_guide.md           # Web scraping request documentation
│   └── analysis_guide.md               # Statistical analysis features guide
└── assets/                             # Documentation assets (images, diagrams)
    ├── images/                         # Screenshots and UI mockups
    ├── diagrams/                       # Architecture and flow diagrams
    └── videos/                         # Tutorial and demo videos
```

## Configuration & Scripts

### Package.json Scripts (`/frontend/package.json`)
```json
{
  "scripts": {
    "dev": "vite --host",
    "build": "tsc && vite build",
    "preview": "vite preview",
    "test": "vitest",
    "test:ui": "vitest --ui",
    "test:coverage": "vitest --coverage",
    "lint": "eslint . --ext ts,tsx --report-unused-disable-directives --max-warnings 0",
    "lint:fix": "eslint . --ext ts,tsx --fix",
    "format": "prettier --write \"src/**/*.{ts,tsx,css,md}\"",
    "type-check": "tsc --noEmit",
    "storybook": "storybook dev -p 6006",
    "build-storybook": "storybook build"
  }
}
```

### Development Scripts (`/scripts/`)
```
scripts/
├── setup.sh                           # Initial project setup and dependency installation
├── dev.sh                             # Start development environment with all services
├── test.sh                            # Run all tests (frontend, backend, e2e)
├── build.sh                           # Build production images and assets
├── deploy.sh                          # Deploy to staging/production environments
├── db-migrate.sh                       # Database migration and seeding script
├── backup.sh                          # Database backup automation script
└── cleanup.sh                         # Clean up development environment and temp files
```

## Environment & Secrets Strategy

### Environment Configuration
- `.env.example` - Template with all required environment variables
- `.env.local` - Local development overrides (gitignored)
- `.env.staging` - Staging environment configuration  
- `.env.production` - Production environment configuration

### Secrets Management
- Local: Environment variables in `.env` files
- Staging/Production: Kubernetes secrets or cloud provider secret management
- API keys stored in secure vaults (AWS Secrets Manager, Azure Key Vault)
- Database credentials managed through cloud provider services

### Configuration Loading Priority
1. Environment variables
2. `.env.local` (development only)
3. `.env.{environment}`
4. `.env`
5. Default values in config files

## Developer Workflows

### Branching Strategy
- `main` - Production-ready code
- `develop` - Integration branch for features
- `feature/*` - Feature development branches
- `hotfix/*` - Critical production fixes
- `release/*` - Release preparation branches

### Pull Request Template (`/.github/PULL_REQUEST_TEMPLATE.md`)
```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing
- [ ] Unit tests added/updated
- [ ] Integration tests added/updated
- [ ] Manual testing completed

## Checklist
- [ ] Code follows style guidelines
- [ ] Self-review completed
- [ ] Documentation updated
```

### Commit Message Convention
```
type(scope): subject

body

footer
```
Types: feat, fix, docs, style, refactor, test, chore

### Code Ownership (`/.github/CODEOWNERS`)
```
# Global owners
* @engineering-leads

# Frontend
/frontend/ @frontend-team
/frontend/src/components/ @ui-team

# Backend
/backend/ @backend-team
/backend/app/services/ @data-team

# Infrastructure
/infra/ @devops-team
/docker-compose*.yml @devops-team

# Documentation
/docs/ @tech-writers @engineering-leads
```

## Testing & QA

### Test Structure
- **Frontend Tests**: `/frontend/tests/` - Vitest + React Testing Library
- **Backend Tests**: `/backend/tests/` - Pytest + FastAPI TestClient  
- **E2E Tests**: `/tests/` - Playwright or Cypress
- **Load Tests**: `/tests/load/` - K6 or Artillery

### Test Configuration
```javascript
// vitest.config.ts (Frontend)
export default defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles: './tests/setup.ts',
    coverage: {
      reporter: ['text', 'html'],
      threshold: {
        global: {
          branches: 80,
          functions: 80,
          lines: 80,
          statements: 80
        }
      }
    }
  }
})
```

```ini
# pytest.ini (Backend)
[tool:pytest]
testpaths = tests
python_files = test_*.py
python_classes = Test*
python_functions = test_*
addopts = --strict-markers --disable-warnings -v
markers =
    unit: Unit tests
    integration: Integration tests
    slow: Slow running tests
```

## API Contract

### OpenAPI Specification (`/backend/openapi.json`)
Auto-generated by FastAPI, available at `/docs` endpoint

```python
# Sample API endpoint structure
@app.get("/api/v1/projects/{project_id}/analysis", 
         response_model=AnalysisResponse,
         tags=["analysis"])
async def get_analysis_results(
    project_id: str,
    current_user: User = Depends(get_current_user)
) -> AnalysisResponse:
    """Get statistical analysis results for a project."""
    pass
```

## MVP Features Coverage Verification

### Core MVP Features Mapping to Directory Structure

#### ✅ Dual-Path Data Input
- **Frontend**: `/src/components/upload/`, `/src/pages/Upload/`, `/src/pages/Scraping/`
- **Backend**: `/app/api/endpoints/upload.py`, `/app/api/endpoints/scraping.py`, `/app/services/file_processing.py`
- **Features**: File upload interface with drag-and-drop, Natural language data requests, Smart input detection

#### ✅ Data Preview & Validation  
- **Frontend**: `/src/components/dashboard/DataPreview`, `/src/hooks/useFileUpload.ts`
- **Backend**: `/app/services/file_processing.py`, `/app/utils/validation.py`
- **Features**: Immediate data profiling, Source preview for scraping requests

#### ✅ Live Processing Dashboard
- **Frontend**: `/src/pages/Dashboard/`, `/src/components/dashboard/LiveDashboard`, `/src/hooks/useWebSocket.ts`
- **Backend**: `/app/api/endpoints/websocket.py`, `/app/services/websocket_manager.py`
- **Features**: Real-time progress tracking, WebSocket connections, Analysis updates

#### ✅ Automated Data Profiling & Quality Assessment
- **Frontend**: `/src/components/dashboard/DataQuality`
- **Backend**: `/app/services/data_cleaning.py`, `/app/utils/data_utils.py`
- **Features**: Real-time detection of data types, Quality metrics, Nulls/duplicates/outliers identification

#### ✅ Comprehensive Data Cleaning Module (9 Sub-modules)
- **Backend**: `/app/services/data_cleaning.py`, `/app/tasks/data_cleaning.py`
- **Sub-modules**:
  1. Data Load & Inspection
  2. Missing Value Management  
  3. Duplicate Detection & Removal
  4. Data Type Correction
  5. Text & Categorical Standardization
  6. Outlier Detection & Treatment
  7. Data Normalization & Scaling
  8. Feature Engineering
  9. Final Data Validation

#### ✅ Basic Statistical Analysis (6 Types)
- **Frontend**: `/src/components/charts/`, `/src/pages/Analysis/Statistics`
- **Backend**: `/app/services/statistical_analysis.py`, `/app/tasks/analysis.py`
- **Analysis Types**:
  1. Basic Descriptive Analytics
  2. Essential Correlation Analysis
  3. Fundamental Distribution Analysis
  4. Core Regression Analysis
  5. Basic Time Series Support
  6. Essential Clustering

#### ✅ Web Scraping Module (5 Features)
- **Frontend**: `/src/pages/Scraping/`, `/src/components/forms/ScrapingRequest`
- **Backend**: `/app/services/web_scraping.py`, `/app/tasks/web_scraping.py`, `/app/utils/scraping_utils.py`
- **Features**:
  1. AI Prompt Interpretation
  2. Intelligent Source Selection
  3. Real-time Scraping Progress
  4. Smart Data Formatting
  5. Source Credibility Assessment

#### ✅ Generative AI Integration (3 Features)
- **Frontend**: `/src/components/common/AIInsights`, `/src/services/ai.ts`
- **Backend**: `/app/services/ai_integration.py`
- **Features**:
  1. Data Cleaning Suggestions
  2. Automated Insights Generation
  3. Query-based Analysis

#### ✅ Visualization & Export (4 Features)
- **Frontend**: `/src/components/charts/`, `/src/pages/Export/`
- **Backend**: `/app/services/export_service.py`, `/app/utils/export_utils.py`
- **Features**:
  1. Interactive Charts (Plotly-based)
  2. Basic Power BI Integration
  3. Export Functionality (CSV/Excel/PDF)
  4. Dashboard View

#### ✅ User Authentication & Project Management
- **Frontend**: `/src/pages/Auth/`, `/src/hooks/useAuth.ts`, `/src/store/authStore.ts`
- **Backend**: `/app/api/endpoints/auth.py`, `/app/core/auth.py`, `/app/core/security.py`
- **Features**: Account creation, Project organization, Secure data handling

#### ✅ Real-time Communication
- **Frontend**: `/src/hooks/useWebSocket.ts`, `/src/services/websocket.ts`, `/src/store/websocketStore.ts`
- **Backend**: `/app/api/endpoints/websocket.py`, `/app/services/websocket_manager.py`
- **Features**: WebSocket connections, Live updates, Progress tracking

#### ✅ File Processing Support
- **Frontend**: `/src/utils/file.ts`, `/src/components/upload/FileValidator`
- **Backend**: `/app/utils/file_utils.py`, `/app/services/file_processing.py`
- **Features**: CSV, Excel (.xlsx, .xls), PDF handling, Validation

#### ✅ Performance Optimization & Security
- **Backend**: `/app/middleware/`, `/app/core/security.py`
- **Infrastructure**: `/infra/`, `/docker-compose*.yml`
- **Features**: Memory management, Isolated processing, Data encryption

### Stage to Directory Mapping

| Implementation Stage | Frontend Directories | Backend Directories | MVP Features Covered | Owner Role | Duration |
|---------------------|----------------------|-------------------- |---------------------|------------|----------|
| Foundation & Core Infrastructure | `/src/store`, `/src/services/api.ts`, `/src/types`, `/src/utils` | `/app/core`, `/app/database.py`, `/app/config.py`, `/app/middleware` | User Authentication & Project Management, Performance Optimization, Security Implementation | DevOps + Backend Lead | 3-4 weeks |
| Data Input & Real-time Processing | `/src/components/upload`, `/src/pages/Upload`, `/src/pages/Scraping`, `/src/hooks/useWebSocket.ts`, `/src/services/websocket.ts` | `/app/api/endpoints/upload.py`, `/app/api/endpoints/websocket.py`, `/app/services/websocket_manager.py`, `/app/services/file_processing.py` | Dual-Path Data Input, Data Preview & Validation, Live Processing Dashboard, File Processing Support | Frontend + Backend Dev | 3-4 weeks |
| Comprehensive Data Cleaning Module | `/src/pages/Analysis/DataCleaning`, `/src/components/dashboard/DataQuality` | `/app/services/data_cleaning.py`, `/app/tasks/data_cleaning.py`, `/app/utils/data_utils.py`, `/app/utils/validation.py` | All 9 Data Cleaning Sub-modules, Automated Data Profiling, Data Quality Assessment | Data Engineer | 4-5 weeks |
| Statistical Analysis Engine | `/src/components/charts`, `/src/pages/Analysis/Statistics`, `/src/services/analysis.ts` | `/app/services/statistical_analysis.py`, `/app/tasks/analysis.py`, `/app/utils/analysis_utils.py`, `/app/api/endpoints/analysis.py` | Basic Statistical Analysis (6 types), Simple Interactive Dashboards | Data Scientist + Backend Dev | 3-4 weeks |
| Web Scraping & AI Integration | `/src/pages/Scraping`, `/src/components/forms`, `/src/hooks/useDataProcessing.ts` | `/app/services/web_scraping.py`, `/app/services/ai_integration.py`, `/app/tasks/web_scraping.py`, `/app/utils/scraping_utils.py`, `/app/api/endpoints/scraping.py` | Web Scraping Module (5 features), Generative AI Integration (3 features) | Backend Dev + AI Specialist | 4-5 weeks |
| Visualization & Export Integration | `/src/components/charts`, `/src/pages/Export`, `/src/services/export.ts`, `/src/components/dashboard` | `/app/services/export_service.py`, `/app/utils/export_utils.py`, `/app/api/endpoints/export.py` | Visualization & Export (4 features), Interactive Charts, Basic Power BI Integration | Frontend + Backend Dev | 3-4 weeks |
| Advanced Features & System Integration | `/src/components/dashboard/LiveDashboard`, `/src/pages/Dashboard`, `/src/hooks/useAuth.ts` | `/app/api/endpoints/auth.py`, `/app/core/auth.py`, `/app/models`, `/app/schemas` | Real-time Communication, Advanced Project Management, Enhanced User Experience | Full Team | 3-4 weeks |
| Testing, Polish & Production Deployment | `/tests`, `/frontend/tests`, `/infra`, `/scripts` | `/tests`, `/backend/tests`, `/infra`, `/migrations` | Performance Requirements, Security Features, Success Metrics Implementation | QA + DevOps | 3-4 weeks |

## Initial Repository Setup Checklist

### Infrastructure & Environment Setup
- [ ] Create repository and initialize Git with proper .gitignore (DevOps - 2 hours)
- [ ] Set up Docker development environment with docker-compose.yml (DevOps - 4 hours)
- [ ] Configure CI/CD pipeline with GitHub Actions (DevOps - 6 hours)
- [ ] Set up MongoDB and Redis instances for development (DevOps - 3 hours)
- [ ] Create environment configuration files and secrets management (DevOps - 2 hours)

### Frontend Foundation
- [ ] Initialize React + Vite project with TypeScript configuration (Frontend Lead - 3 hours)
- [ ] Set up Tailwind CSS and Shadcn/ui component library (Frontend Dev - 4 hours)
- [ ] Configure ESLint, Prettier, and code formatting standards (Frontend Lead - 2 hours)
- [ ] Set up Vitest testing framework and initial test structure (Frontend Dev - 3 hours)
- [ ] Create basic routing structure and layout components (Frontend Dev - 4 hours)
- [ ] Set up Storybook for component development and documentation (Frontend Dev - 3 hours)

### Backend Foundation
- [ ] Initialize FastAPI project with proper structure and configuration (Backend Lead - 3 hours)
- [ ] Set up database connection and ODM/ORM configuration (Backend Dev - 4 hours)
- [ ] Configure Celery task queue with Redis backend (Backend Dev - 4 hours)
- [ ] Set up authentication system with JWT tokens (Backend Dev - 5 hours)
- [ ] Create OpenAPI documentation structure and base endpoints (Backend Lead - 3 hours)
- [ ] Configure logging, monitoring, and error handling middleware (Backend Dev - 4 hours)

### Development Workflow Setup
- [ ] Create pull request templates and code review guidelines (Engineering Lead - 2 hours)
- [ ] Set up CODEOWNERS file and review assignment automation (Engineering Lead - 1 hour)
- [ ] Configure branch protection rules and automated checks (DevOps - 2 hours)
- [ ] Create development scripts for common tasks (setup, testing, building) (DevOps - 3 hours)
- [ ] Set up pre-commit hooks for code quality and formatting (DevOps - 2 hours)

### Documentation & Planning
- [ ] Create comprehensive README with setup instructions (Technical Writer - 4 hours)
- [ ] Document API endpoints and integration patterns (Backend Lead - 4 hours)
- [ ] Create UI/UX documentation and design system guide (Frontend Lead + Designer - 6 hours)
- [ ] Set up development and deployment guides (DevOps + Technical Writer - 4 hours)

### External Service Integration
- [ ] Set up OpenAI API integration and rate limiting (Backend Dev - 3 hours)
- [ ] Configure file storage service (MinIO/S3) for uploads (Backend Dev - 4 hours)
- [ ] Set up monitoring and alerting infrastructure (DevOps - 4 hours)
- [ ] Configure external API integrations and error handling (Backend Dev - 3 hours)

## Example Commands

### Development Setup
```bash
# Clone and setup
git clone <repository-url>
cd ai-data-platform
chmod +x scripts/*.sh
./scripts/setup.sh

# Start development environment
docker-compose up -d
./scripts/dev.sh

# Run tests
./scripts/test.sh

# Build for production
./scripts/build.sh
```

### Docker Commands
```bash
# Development environment
docker-compose up -d

# Production build
docker-compose -f docker-compose.prod.yml build

# Scale services
docker-compose up -d --scale backend=3
```

### Database Operations
```bash
# Database migration
./scripts/db-migrate.sh

# Backup database
./scripts/backup.sh

# Reset development database
docker-compose exec mongodb mongo --eval "db.dropDatabase()"
```

## Directory-Purpose-Owner Mapping

```json
{
  "directory_mapping": [
    {
      "directory": "/frontend/src/components",
      "purpose": "Reusable UI components and design system implementation",
      "suggested_owner": "Frontend Team"
    },
    {
      "directory": "/frontend/src/pages", 
      "purpose": "Page-level components and application routing",
      "suggested_owner": "Frontend Team"
    },
    {
      "directory": "/frontend/src/services",
      "purpose": "API communication and external service integration",
      "suggested_owner": "Frontend + Backend Team"
    },
    {
      "directory": "/backend/app/services",
      "purpose": "Core business logic and data processing services",
      "suggested_owner": "Backend + Data Team"
    },
    {
      "directory": "/backend/app/api/endpoints",
      "purpose": "REST API endpoints and WebSocket handlers",
      "suggested_owner": "Backend Team"
    },
    {
      "directory": "/backend/app/tasks",
      "purpose": "Asynchronous background job processing",
      "suggested_owner": "Backend + Data Team"
    },
    {
      "directory": "/infra",
      "purpose": "Infrastructure as code and deployment configurations",
      "suggested_owner": "DevOps Team"
    },
    {
      "directory": "/docs",
      "purpose": "Project documentation and user guides",
      "suggested_owner": "Technical Writers + Engineering Leads"
    },
    {
      "directory": "/tests",
      "purpose": "End-to-end and integration testing suites",
      "suggested_owner": "QA + Full Development Team"
    }
  ]
}