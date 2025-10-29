# DataIQ Makefile
# Simplifies common development and deployment tasks

.PHONY: help dev prod build clean logs test lint format

# Default target
help:
	@echo "DataIQ Development Commands:"
	@echo "  make dev      - Start development environment"
	@echo "  make prod     - Start production environment"
	@echo "  make build    - Build all Docker images"
	@echo "  make clean    - Stop and remove all containers and volumes"
	@echo "  make logs     - Show logs from all services"
	@echo "  make test     - Run tests"
	@echo "  make lint     - Run linting"
	@echo "  make format   - Format code"

# Development environment
dev:
	@echo "Starting development environment..."
	docker-compose up --build

dev-detached:
	@echo "Starting development environment in background..."
	docker-compose up --build -d

# Production environment
prod:
	@echo "Starting production environment..."
	docker-compose -f docker-compose.prod.yml up --build -d

# Build all images
build:
	@echo "Building all Docker images..."
	docker-compose build
	docker-compose -f docker-compose.prod.yml build

# Stop and clean up
stop:
	@echo "Stopping all services..."
	docker-compose down
	docker-compose -f docker-compose.prod.yml down

clean:
	@echo "Cleaning up containers, networks, and volumes..."
	docker-compose down -v --remove-orphans
	docker-compose -f docker-compose.prod.yml down -v --remove-orphans
	docker system prune -f

# View logs
logs:
	docker-compose logs -f

logs-backend:
	docker-compose logs -f backend

logs-frontend:
	docker-compose logs -f frontend

logs-mongodb:
	docker-compose logs -f mongodb

# Database operations
db-shell:
	@echo "Connecting to MongoDB shell..."
	docker-compose exec mongodb mongosh dataiq

db-backup:
	@echo "Creating database backup..."
	docker-compose exec mongodb mongodump --db dataiq --out /data/backup

# Backend operations
backend-shell:
	@echo "Connecting to backend container..."
	docker-compose exec backend bash

backend-test:
	@echo "Running backend tests..."
	docker-compose exec backend python -m pytest

backend-lint:
	@echo "Running backend linting..."
	docker-compose exec backend flake8 app/
	docker-compose exec backend black --check app/
	docker-compose exec backend isort --check-only app/

backend-format:
	@echo "Formatting backend code..."
	docker-compose exec backend black app/
	docker-compose exec backend isort app/

# Frontend operations
frontend-shell:
	@echo "Connecting to frontend container..."
	docker-compose exec frontend sh

frontend-test:
	@echo "Running frontend tests..."
	docker-compose exec frontend npm test

frontend-lint:
	@echo "Running frontend linting..."
	docker-compose exec frontend npm run lint

frontend-format:
	@echo "Formatting frontend code..."
	docker-compose exec frontend npm run format

# Combined operations
test: backend-test frontend-test

lint: backend-lint frontend-lint

format: backend-format frontend-format

# Health checks
health:
	@echo "Checking service health..."
	@curl -f http://localhost:8000/api/v1/health || echo "Backend health check failed"
	@curl -f http://localhost:3000 || echo "Frontend health check failed"

# Install dependencies
install-backend:
	@echo "Installing backend dependencies..."
	cd backend && pip install -r requirements.txt -r requirements-dev.txt

install-frontend:
	@echo "Installing frontend dependencies..."
	cd frontend && npm install

install: install-backend install-frontend

# Setup development environment
setup:
	@echo "Setting up development environment..."
	cp backend/.env.example backend/.env
	make install
	@echo "Setup complete! Run 'make dev' to start the application."