# Architecture Validation

`npx buildspec doctor` performs deterministic architecture checks in addition to configuration and workspace-integrity checks. It never generates or approves decisions, and it never edits your documents.

These checks verify structure and references only. They do not prove that an architecture is correct, secure or complete in a semantic sense.

## Artifact expectations

Expectations depend on the explicit `project.stage` in `.architect/project.yaml`. Nothing is required at the `discovery` stage.

| Declared stage | Expected artifact | Severity if missing |
|---|---|---|
| `requirements` and later | `.architect/requirements/PRD.md` or `USER_STORIES.md` | WARNING |
| `architecture` and later | `.architect/architecture/ARCHITECTURE.md` | WARNING |
| `implementation` and later | `.architect/implementation/IMPLEMENTATION_PLAN.md` | WARNING |
| `maintenance` | `.architect/audits/ARCHITECTURE_AUDIT.md` | WARNING |

These are incomplete-planning warnings, not failures. Move `project.stage` back if an artifact is intentionally not created yet.

## Conditional artifacts

Triggered only by explicit configuration values, never by document keywords:

- `constraints.technology` contains a database term → expect `.architect/database/DATABASE_DESIGN.md` or `ERD.mmd`.
- `constraints.technology` contains an API term → expect `.architect/api/API_SPECIFICATION.md`.
- `constraints.privacy` is non-empty, or technology contains a security term → expect `.architect/security/THREAT_MODEL.md`.
- `constraints.hosting` is concrete (not `unknown`/`undecided`) and stage is `implementation`+ → expect `.architect/infrastructure/DEPLOYMENT.md`.

Misses are WARNINGs. Optional artifacts (for example an ERD when a database design exists) are never flagged.

## Decisions

- If `project.stage` is `architecture` or later and `decisions.architecture_style` is empty or `undecided`/`unknown`/`tbd`, `doctor` reports an **ERROR**. Architecture style is a consequential decision that requires an explicit human choice.
- Decision records under `.architect/decisions/ADR-*.md` are validated only when they exist. The format is in `templates/architecture/ADR.md`:
  - `- Status: proposed` → WARNING, awaiting human approval.
  - `- Status: accepted` with an empty `Approver` or empty `## Rationale` → WARNING.
  - Missing or unknown status → WARNING.
  - `Supersedes`/`Superseded by` or in-document `ADR-###` references that do not resolve → WARNING.
- BuildSpec never marks a decision approved. Status and approver are human-authored.

## Consistency

- Missing local references in architecture Markdown (`.architect/requirements`, `architecture`, `decisions`, `database`, `api`, `security`, `infrastructure`, `implementation`, `audits`) → WARNING. Fenced code blocks, external URLs, anchors and placeholders are ignored.
- `PROJECT_CONTEXT.md` `- Name:` / `- Current stage:` conflicting with `project.yaml` → WARNING.
- References to nonexistent ADR files → WARNING.

## Severity and exit codes

- `ERROR` — a consequential decision is unresolved (or existing configuration/workspace errors).
- `WARNING` — incomplete stage artifacts, conditional artifacts, pending decisions or broken references.
- `INFO` — advisory notes (for example a legacy configuration).

`doctor` exits non-zero only when at least one ERROR exists. Architecture warnings never fail the run.

## What doctor does not validate

- Whether the architecture is correct, secure, scalable or appropriate.
- Semantic contradictions inferred from keywords or prose.
- Whether a technical contract matches an implementation.
- Whether a human approval was legitimate.

Those require human review and the relevant BuildSpec workflow.
