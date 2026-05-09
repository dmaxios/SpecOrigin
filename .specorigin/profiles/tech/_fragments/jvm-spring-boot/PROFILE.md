# Fragment: `jvm-spring-boot` (tech-fragment)

**Kind:** tech-fragment
**Version:** 1.0.0

## Purpose

JVM backend rooted in Spring Boot conventions. Java first; Kotlin acceptable. Captures language-level ergonomics: code style, formatter, linter, dependency ecosystem, test framework.

## When included

Resolved by the project-description block when `backend_language` is `java` or `kotlin` AND `backend_framework` is `spring-boot`. For Quarkus, Ktor, Micronaut, etc., author a sibling fragment (`jvm-quarkus`, `jvm-ktor`).

## What it asserts

- Java 21 LTS or Kotlin 2.0+ (Java preferred unless project has stated Kotlin reasons).
- Build via Maven or Gradle. Maven preferred for projects targeting long-stable enterprise environments; Gradle for projects with complex multi-module needs.
- Code style: Google Java Style (Java) or Kotlin official style (Kotlin); enforced via Spotless plugin in CI.
- Static analysis: SpotBugs + PMD (Java); Detekt (Kotlin); enforced as build-failing.
- Test stack: JUnit 5 (Jupiter); AssertJ for fluent assertions; Mockito for mocking; testcontainers for integration tests.
- Dependency management: BOM-pinning via Spring Boot's parent POM / dependency-management plugin; Maven Central + (optional) internal mirror for on-prem.
- Logging: SLF4J facade; Logback implementation; structured JSON appender for production.

## What it does NOT assert

- Specific Spring modules — project decision (Web, WebFlux, Data JPA, Security, etc.).
- Build tool wins between Maven vs Gradle — project decision; profile pins via `defaults.dev.coding-standard.build_tool` only when the project elects.
- Specific persistence layer — handled by the database fragment (e.g. `postgres-relational`) + project's choice of JPA / JDBC / R2DBC.

## Maintenance

- Java LTS cadence: 2 years. Profile reviews against current LTS.
- Spring Boot major-version cadence: ~12 months. Profile reviews quarterly during a major-version window.
