install:
	pip install -e ".[dev,agents,db]"

lint:
	ruff check .

test:
	pytest -v

run:
	uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000

infra:
	docker compose up --build

# Cloud Foundry deployment
cf-login:
	@echo "Logging into Cloud Foundry..."
	cf login -a $(CF_API)

cf-deploy:
	@echo "Deploying to Cloud Foundry..."
	cf push -f manifest.yml

cf-logs:
	cf logs finguard-ai --recent

cf-restart:
	cf restart finguard-ai

# Database migrations
db-migrate:
	psql $(DATABASE_URL) < infra/postgres/init.sql

.PHONY: install lint test run infra cf-login cf-deploy cf-logs cf-restart db-migrate
