# Stack Adoption Guidance

BuildSpec is stack-agnostic. It provides a shared engineering process; it does not prescribe a framework, database, hosting provider or architecture style.

Use these guides as starting points, not as pre-approved architecture decisions:

- [FastAPI service example](../examples/fastapi-service/README.md)
- [Django application example](../examples/django-application/README.md)
- [React frontend example](../examples/react-frontend/README.md)

## Existing repositories

For an existing codebase:

1. Run `npx buildspec init .` from the repository root.
2. Review any existing agent instructions and `.architect/` files. BuildSpec preserves files that already exist.
3. Ask the agent to inspect source code, tests, dependency manifests, migrations, API definitions and deployment configuration.
4. Record the observed architecture separately from recommendations.
5. Map current modules and data ownership before proposing structural changes.
6. Define acceptance criteria and run the existing test suite before implementation.
7. Approve architecture or data-boundary changes before asking the agent to implement them.

Do not assume that an existing application should be rewritten or split into services.

## FastAPI

Focus discovery on:
- Application entry points, routers and dependency injection.
- Pydantic request/response models and API versioning.
- Authentication, authorization and tenant boundaries.
- Persistence layer, transaction boundaries and migrations.
- ASGI server, configuration and deployment process.

Avoid assuming that every router needs its own service or that async code is automatically beneficial.

## Django

Focus discovery on:
- Django project configuration and app boundaries.
- Models, migrations, managers and database constraints.
- Authentication, permissions, middleware and admin customizations.
- Forms, serializers, views and API boundaries.
- Static/media handling, background jobs and deployment settings.

Preserve Django conventions where they fit. Do not introduce a second ORM or duplicate authorization logic without a documented reason.

## React

Focus discovery on:
- Routes, page composition and component boundaries.
- Server state versus local UI state.
- API client, authentication flow and error handling.
- Form validation, accessibility and loading/empty/error states.
- Build tooling, environment variables and deployment output.

Keep backend authorization authoritative. Do not treat hidden UI controls as security controls.

## Full-stack and monorepo projects

For a frontend/backend repository, define:
- Which application owns each domain rule and data entity.
- API contracts and compatibility expectations.
- Authentication and authorization responsibilities.
- Shared package boundaries and release coordination.
- How each application is built, tested and deployed.

Use separate project contexts only when the applications have genuinely distinct ownership or delivery lifecycles. Otherwise, maintain one coherent system context with explicit component boundaries.

## Validation

A stack example is not proof that an application's implementation is correct. Validate the actual repository with its own test, type-check, lint, build, migration and deployment checks.
