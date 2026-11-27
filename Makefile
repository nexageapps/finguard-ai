install:
	pip install -e ".[dev,agents,demo]"

lint:
	ruff check .

test:
	pytest

run:
	uvicorn apps.api.main:app --reload --host 0.0.0.0 --port 8000

infra:
	docker compose up --build
