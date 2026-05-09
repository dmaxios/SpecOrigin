# Fragment: `dotnet-aspnet` (tech-fragment)

**Kind:** tech-fragment
**Version:** 1.0.0

## Purpose

.NET backend rooted in ASP.NET Core conventions. Captures language-level ergonomics: .editorconfig, formatter, analyzers, dependency ecosystem, test framework.

## When included

Resolved by the project-description block when `backend_language: dotnet` AND `backend_framework: aspnet` (or `minimal-apis`).

## What it asserts

- .NET 8 LTS (or later LTS at time of authoring).
- Build via `dotnet` CLI; `csproj` SDK-style projects.
- Code style: Microsoft .NET coding conventions; enforced via `.editorconfig` + `dotnet format` in CI.
- Static analysis: built-in Roslyn analyzers + StyleCop.Analyzers + Microsoft.CodeAnalysis.NetAnalyzers; nullable reference types enabled (`<Nullable>enable</Nullable>`).
- Test stack: xUnit (preferred) or NUnit; FluentAssertions; Moq for mocking; Testcontainers.NET for integration tests.
- Dependency management: NuGet with `<PackageReference>` central-package-management (Directory.Packages.props); NuGet.org + (optional) internal mirror.
- Logging: Microsoft.Extensions.Logging facade; Serilog implementation; structured-JSON sink for production.

## What it does NOT assert

- Specific persistence layer — handled by the database fragment (`postgres-relational`) + project's choice of EF Core / Dapper / ADO.NET.
- Specific authentication scheme beyond the IAM fragment (`keycloak-iam`) — project decision.
- Whether to use Minimal APIs vs MVC controllers — project decision; both are valid ASP.NET Core idioms.

## Maintenance

- .NET LTS cadence: 2 years even, 1 year odd. Profile reviews against current LTS.
- ASP.NET Core major-version cadence aligns with .NET. Quarterly review during major-version windows.
