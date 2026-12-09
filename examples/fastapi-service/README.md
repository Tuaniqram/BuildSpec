# Example: FastAPI Service

This example shows how to apply BuildSpec to a Python API service. It is a discovery and design guide, not a prebuilt application or mandatory architecture.

## Scenario

A team is creating or maintaining a JSON API with FastAPI. The service may expose business capabilities to a web or mobile client.

## Initialize

From the service repository root:

```bash
npx buildspec@latest init .
npx buildspec doctor
```

Complete `.architect/project.yaml` and `.architect/PROJECT_CONTEXT.md` with the actual users, outcomes, constraints and known integrations.

## Inspect before designing

Ask the agent to identify:
- FastAPI application entry point and router structure.
- Pydantic schemas and API versioning conventions.
- Dependency injection and authentication/authorization.
- Database models, transaction boundaries and migrations.
- Background tasks, external APIs and error handling.
- Test layout, environment configuration and deployment command.

## Questions to resolve

- Which users or systems may call each endpoint?
- Which operations require authentication and which require authorization?
- What data is owned by this service?
- Are operations synchronous, asynchronous or long-running?
- What compatibility guarantees do clients require?
- How are secrets, migrations, health checks and rollbacks handled?

## Expected artifacts

Use the relevant BuildSpec templates to produce:
- Problem statement and functional/non-functional requirements.
- API contract with request, response and error behavior.
- Data model and migration strategy where persistence is needed.
- Security threat model and authorization rules.
- Deployment and operational requirements.
- Bounded implementation tasks with tests and acceptance criteria.

Do not assume PostgreSQL, Redis, microservices or a particular hosting provider unless project evidence and requirements justify them.
