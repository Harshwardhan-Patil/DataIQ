---
trigger: always_on
description: Expert technical analyst and implementation planner for Product Requirements Documents (PRDs). Creates comprehensive, actionable implementation plans with feature analysis, tech stack research, and staged development roadmaps.
globs: ["*.md", "PRD.md", "requirements.md", "specs.md"]
---

# [Project Name] - Implementation Plan

## Executive Summary
- Brief project overview, key objectives, success metrics, recommended timeline, and team structure.

## Feature Analysis
### MVP Features (Must-Have)
- [ ] **File Upload Interface:** Support CSV, Excel, PDF with drag-and-drop. [Complexity: Medium] [Effort: 1-2 weeks]
- [ ] **Natural Language Data Requests:** Text input for data collection prompts with AI interpretation. [Complexity: High] [Effort: 2-3 weeks]
- [ ] **Automated Data Profiling:** Real-time detection of data types, column stats, and quality metrics. [Complexity: Medium] [Effort: 1-2 weeks]
- [ ] **Data Cleaning Module:** Manage missing values, remove duplicates, correct data types, and standardize text. [Complexity: High] [Effort: 2-3 weeks]
- [ ] **AI-Powered Suggestions:** Generate data cleaning recommendations and natural language summaries of findings. [Complexity: High] [Effort: 2-3 weeks]
- [ ] **Interactive Charts & Export:** Plotly-based visualizations and export to CSV/Excel/PDF. [Complexity: Medium] [Effort: 1-2 weeks]

### Planned Features (Should-Have)
- [ ] **User Authentication:** Account creation and project management. [Complexity: Medium] [Effort: 1-2 weeks]
- [ ] **Advanced Statistical Analysis:** Go beyond basic descriptive stats. [Complexity: High] [Effort: 4-6 weeks]

### Future Features (Nice-to-Have)
- [ ] **Collaboration & Sharing:** Project sharing, version control, etc. [Complexity: High] [Effort: 4-6 weeks]
- [ ] **Enterprise Features:** Advanced Power BI integration, API access. [Complexity: Very High] [Effort: 12-16 weeks]

## Recommended Technology Stack
### Frontend
- **Framework**: React with Vite - [React Docs](https://react.dev/)
- **Styling**: Tailwind CSS - [Tailwind Docs](https://tailwindcss.com/docs)
- **UI Components**: Shadcn/ui - [Shadcn/ui Docs](https://ui.shadcn.com/)
- **Charts**: Plotly.js - [Plotly.js Docs](https://plotly.com/javascript/)
- **Reasoning**: Modern, fast developer experience with a rich ecosystem.

### Backend
- **Framework**: FastAPI (Python) - [FastAPI Docs](https://fastapi.tiangolo.com/)
- **Task Queue**: Celery with Redis - [Celery Docs](https://docs.celeryq.dev/)
- **AI Integration**: OpenAI GPT API - [OpenAI API Docs](https://platform.openai.com/docs)
- **Data Processing**: Pandas, NumPy - [Pandas Docs](https://pandas.pydata.org/docs/)
- **Web Scraping**: Scrapy, BeautifulSoup - [Scrapy Docs](https://docs.scrapy.org/)
- **Reasoning**: High-performance async framework ideal for data processing and ML workloads.

### Database & Infrastructure
- **Database**: MongoDB - [MongoDB Docs](https://www.mongodb.com/docs/)
- **File Storage**: AWS S3 - [AWS S3 Docs](https://docs.aws.amazon.com/s3/)
- **Caching**: Redis - [Redis Docs](https://redis.io/docs/)
- **Containerization**: Docker - [Docker Docs](https://docs.docker.com/)
- **Real-time**: WebSockets - [FastAPI WebSocket Docs](https://fastapi.tiangolo.com/advanced/websockets/)
- **Reasoning**: Scalable and flexible NoSQL DB with robust caching and container orchestration.

## System Architecture
[High-level description of system components and data flow, including frontend-backend communication, data processing pipelines, and integration points.]

## Implementation Roadmap

### Stage 1: Foundation & Setup (Est: 3-4 weeks)
**Team**: Full team (Frontend, Backend, DevOps)
**Deliverables**: Dev environment, core architecture, CI/CD pipeline.
- [ ] Setup Frontend (React/Vite) and Backend (FastAPI) projects [Full Stack - 3-4 days]
- [ ] Configure Docker, DB (MongoDB), and Cache (Redis) [DevOps/Backend - 4-5 days]
- [ ] Implement basic CI/CD pipeline with automated testing [DevOps - 1 week]
- [ ] Design core DB schemas and API structure [Backend - 3-4 days]
- [ ] Set up frontend routing, layout, and state management [Frontend - 3-4 days]

### Stage 2: Core MVP - Data Input & Processing (Est: 6-8 weeks)
**Dependencies**: Stage 1
**Team**: Frontend + Backend
**Deliverables**: File upload, basic data profiling and cleaning.
- [ ] Implement file upload UI (drag-and-drop) and backend parsing (CSV, Excel) [Full Stack - 2 weeks]
- [ ] Build core data profiling engine (type detection, basic stats) [Backend - 1-2 weeks]
- [ ] Implement live processing dashboard with WebSocket updates [Full Stack - 1-2 weeks]
- [ ] Build initial data quality assessment (nulls, duplicates) [Backend - 1-2 weeks]

### Stage 3: Advanced Cleaning & Basic Analytics (Est: 6-8 weeks)
**Dependencies**: Stage 2
**Team**: Backend-heavy
**Deliverables**: Advanced data cleaning module, basic statistical analysis.
- [ ] Implement advanced missing value & duplicate detection [Backend - 2-3 weeks]
- [ ] Add outlier detection, text standardization, and feature engineering [Backend - 2-3 weeks]
- [ ] Build modules for descriptive stats, correlation, and distribution analysis [Backend - 2 weeks]

### Stage 4: Web Scraping & AI Integration (Est: 8-10 weeks)
**Dependencies**: Stage 3
**Team**: Backend, AI/ML Specialist
**Deliverables**: Intelligent web scraping, AI-powered insights.
- [ ] Build AI prompt interpretation for scraping requests [Backend - 2-3 weeks]
- [ ] Implement scraping engine with source selection and progress tracking [Backend - 2-3 weeks]
- [ ] Integrate OpenAI API for data cleaning suggestions and insight generation [Backend - 2-3 weeks]
- [ ] Create a natural language query system for processed data [Backend - 2-3 weeks]

### Stage 5: Visualization, Export & Production (Est: 4-6 weeks)
**Dependencies**: Stage 4
**Team**: Full team
**Deliverables**: Polished UI, export features, production-ready system.
- [ ] Implement interactive charts (Plotly.js) and a comprehensive dashboard [Frontend - 2 weeks]
- [ ] Build export functionality (CSV, Excel, PDF reports) and basic Power BI integration [Backend - 1-2 weeks]
- [ ] Conduct comprehensive E2E testing, performance optimization, and security hardening [Full team - 1-2 weeks]
- [ ] Finalize documentation and deploy to production [DevOps - 1 week]

## Risk Assessment
- **High Risk**: **AI & Scraping Complexity**: AI prompt engineering and legal/ethical issues of scraping.
  - *Mitigation*: Prototype early, implement ethical guards (robots.txt, rate limits), seek legal review.
- **Medium Risk**: **Performance & Scalability**: Handling large datasets and real-time updates.
  - *Mitigation*: Use streaming/chunking for large files, load test, build a modular architecture.
- **Low Risk**: **Standard Features**: File uploads and basic analytics use well-established libraries.
  - *Mitigation*: Use proven libraries and write comprehensive unit tests.

## Success Metrics & Testing
- **Metrics**: 90% of files (<100MB) process in <2 min; dashboard loads <3s.
- **Testing**:
  - **Unit Testing**: For data processing algorithms.
  - **Integration Testing**: For E2E user workflows.
  - **Performance Testing**: Load testing with large datasets.
  - **Security Testing**: Input validation and authentication checks.

## Resource Requirements
- **Team**: Tech Lead, 2-3 Backend Devs, 1-2 Frontend Devs, 1 DevOps, 1 QA, 0.5 AI/ML Specialist.
- **External**: Cloud hosting (AWS/GCP), OpenAI API credits, DB hosting.
- **Budget**: Consider team salaries for a 6-8 month project, plus cloud/API costs.