# Fragment: `python-fastapi` (tech-fragment)

**Kind:** tech-fragment
**Version:** 1.0.0

## Purpose

Python backend rooted in FastAPI conventions. Captures language-level ergonomics: PEP 8 + type hints, formatter, linter, dependency manager, test framework.

## When included

Resolved by the project-description block when `backend_language: python` AND `backend_framework: fastapi`. For Django, Flask, Litestar, etc., author a sibling fragment (`python-django`, `python-flask`, `python-litestar`).

## What it asserts

- Python 3.12+ (current stable; 3.11 acceptable for legacy compatibility windows).
- Type hints required on all public APIs; enforced by mypy in `--strict` mode in CI.
- Code style: PEP 8 via Ruff (formatter + linter combined); Ruff replaces Black + isort + Flake8 + pylint in modern projects.
- Test stack: pytest + pytest-asyncio (FastAPI async test); httpx for HTTP-level tests; testcontainers-python for integration tests.
- Dependency management: uv (preferred for new projects) or Poetry; pinning via lockfile; never bare requirements.txt with floating versions.
- Logging: structlog (preferred) or stdlib logging configured for JSON output via python-json-logger.
- Pydantic v2+ for schema validation (matches FastAPI's idiom).

## What it does NOT assert

- Specific persistence ORM (SQLAlchemy 2.0+ for relational; project decision).
- Async vs sync HTTP — FastAPI supports both; project decision.
- Specific worker model (uvicorn / gunicorn + uvicorn workers / hypercorn) — deployment-fragment territory.

## Maintenance

- Python release cadence: 12 months. Profile reviews at each minor-release window.
- Tooling churn (Ruff is rapidly replacing Black/isort/Flake8/pylint); 12-month review cadence.
