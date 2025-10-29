# AI-Powered DataIQ

A comprehensive data cleaning and analysis platform that combines automated data processing with AI-powered insights.

## Features

### Core Functionality
- **File Upload & Processing**: Support for CSV, Excel, PDF with drag-and-drop interface
- **Automated Data Profiling**: Real-time detection of data types, column statistics, and quality metrics
- **Data Cleaning Module**: Handle missing values, remove duplicates, correct data types, and standardize text
- **AI-Powered Suggestions**: Generate data cleaning recommendations and natural language summaries
- **Interactive Visualizations**: Plotly-based charts and comprehensive dashboards
- **Export Capabilities**: Export cleaned data to CSV, Excel, and PDF formats

### Advanced Features
- **Web Scraping**: Intelligent data collection from web sources
- **User Authentication**: Secure account management and project collaboration
- **Project Management**: Organize datasets and analyses by project
- **Real-time Processing**: WebSocket-based progress tracking
- **RESTful API**: Complete backend API for all operations

## Architecture

### Frontend
- **React 18** with **Vite** for fast development
- **TypeScript** for type safety
- **Tailwind CSS** for styling
- **Shadcn/ui** for UI components
- **Framer Motion** for animations

### Backend
- **FastAPI** (Python) for high-performance async API
- **MongoDB** with **Beanie ODM** for flexible data storage
- **JWT Authentication** for secure user management
- **Pandas & NumPy** for data processing
- **Motor** for async MongoDB operations

### Infrastructure
- **Docker & Docker Compose** for containerization
- **Redis** for caching and session management
- **Nginx** for reverse proxy and load balancing
- **MongoDB** for primary data storage

## Quick Start

### Prerequisites
- Docker and Docker Compose
- Git

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd DataIQ
   ```

2. **Set up environment variables**
   ```bash
   cp backend/.env.example backend/.env
   # Edit backend/.env with your configuration
   ```

3. **Start the development environment**
   ```bash
   make dev
   ```

   Or manually:
   ```bash
   docker-compose up --build
   ```

4. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:8000
   - API Documentation: http://localhost:8000/docs

## Available Commands

### Development
```bash
make dev          # Start development environment
make dev-detached # Start in background
make stop         # Stop all services
make clean        # Clean up containers and volumes
```

### Production
```bash
make prod         # Start production environment
make build        # Build all Docker images
```

### Monitoring
```bash
make logs         # View all logs
make logs-backend # Backend logs only
make logs-frontend# Frontend logs only
make health       # Check service health
```

### Development Tools
```bash
make test         # Run all tests
make lint         # Run linting
make format       # Format code
make backend-shell# Access backend container
make frontend-shell# Access frontend container
```

### Database Operations
```bash
make db-shell     # MongoDB shell access
make db-backup    # Create database backup
```

## Configuration

### Environment Variables

Create a `.env` file in the `backend` directory:

```env
# Database
MONGODB_URL=mongodb://localhost:27017
MONGODB_DB_NAME=dataiq

# Authentication
SECRET_KEY=your-super-secret-key-here
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# CORS
BACKEND_CORS_ORIGINS=http://localhost:3000,http://localhost:5173

# File Storage
UPLOAD_DIR=./uploads

# Admin User
FIRST_SUPERUSER=admin@dataiq.com
FIRST_SUPERUSER_PASSWORD=changeme
```

## Project Structure

```
DataIQ/
├── frontend/                 # React frontend application
│   ├── src/
│   │   ├── components/      # Reusable UI components
│   │   ├── pages/          # Page components
│   │   ├── hooks/          # Custom React hooks
│   │   ├── services/       # API services
│   │   ├── store/          # State management
│   │   └── types/          # TypeScript types
│   ├── Dockerfile          # Development Docker config
│   └── Dockerfile.prod     # Production Docker config
├── backend/                 # FastAPI backend application
│   ├── app/
│   │   ├── api/            # API endpoints
│   │   ├── core/           # Core functionality
│   │   ├── models/         # Database models
│   │   ├── schemas/        # Pydantic schemas
│   │   ├── services/       # Business logic
│   │   └── utils/          # Utility functions
│   ├── requirements.txt    # Python dependencies
│   ├── Dockerfile          # Development Docker config
│   └── Dockerfile.prod     # Production Docker config
├── infra/                  # Infrastructure configuration
│   ├── mongodb/           # MongoDB initialization
│   └── nginx/             # Nginx configuration
├── docker-compose.yml      # Development environment
├── docker-compose.prod.yml # Production environment
├── Makefile               # Development commands
└── README.md              # This file
```

## API Endpoints

### Authentication
- `POST /api/v1/auth/register` - User registration
- `POST /api/v1/auth/login` - User login
- `GET /api/v1/auth/me` - Get current user
- `PUT /api/v1/auth/me` - Update user profile

### File Upload & Processing
- `POST /api/v1/upload/file` - Upload and process file
- `GET /api/v1/upload/datasets` - List user datasets
- `GET /api/v1/upload/datasets/{id}` - Get dataset details
- `PUT /api/v1/upload/datasets/{id}` - Update dataset
- `DELETE /api/v1/upload/datasets/{id}` - Delete dataset

### Health & Monitoring
- `GET /api/v1/health` - Health check
- `GET /api/v1/health/liveness` - Liveness probe
- `GET /api/v1/health/readiness` - Readiness probe

## Testing

### Backend Tests
```bash
make backend-test
# or
docker-compose exec backend python -m pytest
```

### Frontend Tests
```bash
make frontend-test
# or
docker-compose exec frontend npm test
```

## Deployment

### Production Deployment
```bash
# Set up production environment variables
cp .env.example .env.prod
# Edit .env.prod with production values

# Deploy
make prod
```

### Environment Variables for Production
```env
MONGO_ROOT_USERNAME=admin
MONGO_ROOT_PASSWORD=secure-password
MONGO_DB_NAME=dataiq
SECRET_KEY=super-secure-secret-key
BACKEND_CORS_ORIGINS=https://yourdomain.com
VITE_API_URL=https://api.yourdomain.com/api/v1
```

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For support, please open an issue on GitHub or contact the development team.

## Roadmap

- [ ] Advanced statistical analysis
- [ ] Machine learning integration
- [ ] Collaboration features
- [ ] API rate limiting
- [ ] Advanced export formats
- [ ] Real-time collaboration
- [ ] Mobile application on the project's architecture, implementation, and usage.
