# Templates

Templates are reusable starting points under `.architect/templates/`. Copy one into the relevant `.architect/` subdirectory when a project actually needs it; do not create empty artifacts to match the full set.

| Template | Use it for | Typical workflow |
|---|---|---|
| `requirements/PRD.md` | Problem, goals, scope, functional and non-functional requirements, traceability | 02 requirements |
| `requirements/USER_STORIES.md` | User stories with stable IDs and acceptance criteria | 02 requirements |
| `architecture/ARCHITECTURE.md` | Boundaries, components, data flows, trade-offs, ADR links | 03 architecture |
| `architecture/ADR.md` | Architecture decision record with status, approver, rationale and consequences | 03 architecture |
| `database/DATABASE_DESIGN.md` | Entities, relationships, constraints, retention, migrations | 04 technical design |
| `database/ERD.mmd` | Mermaid entity-relationship sketch | 04 technical design |
| `api/API_SPECIFICATION.md` | Endpoints, permissions, request/response and error contracts | 04 technical design |
| `security/THREAT_MODEL.md` | Assets, trust boundaries, threats, mitigations, residual risk | 04 technical design |
| `infrastructure/DEPLOYMENT.md` | Environments, secrets, release, rollback, observability | 04 technical design |
| `implementation/IMPLEMENTATION_PLAN.md` | Bounded tasks with traceability, acceptance criteria and tests | 06 implementation plan |
| `audits/ARCHITECTURE_AUDIT.md` | Evidence-backed conformance findings and remediation | 08 audit |

Project-level files:

- `project/project.yaml` — machine-readable configuration (generated as `.architect/project.yaml`).
- `project/PROJECT_CONTEXT.md` — project narrative (generated as `.architect/PROJECT_CONTEXT.md`).
- `project/START_HERE.md` — beginner orientation (generated as `.architect/START_HERE.md`).
- `project/WORKSPACE.md` — workspace structure reference.
- `project/traceability.yaml` — optional manifest starter for explicit requirements, components, decisions, tasks, tests and relationships. Copy it to `.architect/traceability/traceability.yaml` only when adopting traceability.

Templates are guidance, not mandatory deliverables. Keep artifacts concise and update them when approved decisions change.
