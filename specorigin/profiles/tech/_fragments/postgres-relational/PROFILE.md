# Fragment: `postgres-relational` (tech-fragment)

**Kind:** tech-fragment
**Version:** 1.0.0

## Purpose

PostgreSQL as the project's primary relational database. Captures schema-migration discipline, connection-pooling expectations, backup/restore posture, and operational defaults.

## When included

Resolved by the project-description block when `database: postgres` is declared. Also includable directly by curated umbrella profiles.

## What it asserts

- PostgreSQL current major LTS (16+) with `psql` client compatibility.
- Schema migrations as first-class artifacts (Flyway / Liquibase / Alembic / Goose / similar — language-fragment-driven; this fragment does not pin one tool).
- Migrations forward-only by default; rollback procedures documented per breaking change.
- Connection pooling at the application layer (HikariCP, asyncpg pool, Npgsql pool, etc.).
- Backups: WAL archiving + nightly base backups; PITR (point-in-time recovery) capability validated quarterly.
- TLS enabled for all connections; client-certificate auth optional; password auth via SCRAM-SHA-256.

## What it does NOT assert

- Specific migration tool — language-fragment territory.
- Specific schema (DDL is project-specific, not profile-driven).
- Sharding / replication topology — production-engineering concern, not v4-profile concern.

## Maintenance

- PostgreSQL major-version cadence: ~12 months. Profile reviews against current LTS.
- TLS / SCRAM-SHA-256 baseline stable; review at 24 months for crypto-agility updates.
