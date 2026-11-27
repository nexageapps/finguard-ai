install:
	pip install -e ".[dev]"

lint:
	ruff check .

test:
	pytest

run:
	uvicorn apps.api.main:app --reload --host 0.0.0.0 --port 8000

infra:
	docker compose up --build
