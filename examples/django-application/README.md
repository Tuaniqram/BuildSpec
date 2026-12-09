# Example: Django Application

This example demonstrates BuildSpec adoption for a Django web application or API-backed platform. It is guidance for discovery and design, not a prescribed Django architecture.

## Scenario

A team is extending an existing Django application or starting a new product with domain models, user accounts, permissions and administrative workflows.

## Initialize

From the Django repository root:

```bash
npx buildspec@latest init .
npx buildspec doctor
```

Complete `.architect/project.yaml` and `.architect/PROJECT_CONTEXT.md` using confirmed project information.

## Inspect before designing

Ask the agent to identify:
- Django project settings and installed applications.
- Models, relationships, constraints, managers and migrations.
- Authentication, permissions, middleware and session behavior.
- Views, forms, serializers and URL routing.
- Admin customizations and background processing.
- Static/media storage, environment settings and deployment process.

## Questions to resolve

- Which app or module owns each domain concept?
- Which roles can read or change each resource?
- What invariants must the database enforce?
- How will schema changes be rolled out safely?
- Which actions need audit history or asynchronous processing?
- How are secrets, user uploads, backups and recovery managed?

## Expected artifacts

Create only the artifacts the project needs:
- Requirements and role/permission matrix.
- Domain model and database constraints.
- API or web interaction contracts.
- Security and privacy review.
- Migration and deployment plan.
- Testable implementation tasks.

Preserve Django's built-in capabilities when appropriate. Do not add a separate service layer, second ORM or distributed architecture without a demonstrated requirement.
