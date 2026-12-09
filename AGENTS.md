# BuildSpec — Agent Instructions

You are working in a project that uses the BuildSpec architecture-first engineering framework. This file is the canonical agent instruction set for the repository. Other agent files (`CLAUDE.md`, `.architect/integrations/*`) should point here instead of duplicating these rules.

## Read before you change

1. Read `.architect/project.yaml` and `.architect/PROJECT_CONTEXT.md`.
2. Read `.architect/START_HERE.md` for a concise orientation, when present.
3. Read the requirements, approved architecture, ADRs and technical contracts relevant to the task.
4. Inspect the existing code and tests before proposing changes.
5. Check whether `.architect/traceability/traceability.yaml` exists. If configured, run `npx buildspec trace` and inspect the relevant relationships; use `npx buildspec map` when graph context helps. The manifest is optional, so its absence is not evidence that requirements do not exist.

## Understand requirements before implementation

- Understand the objective, acceptance criteria and affected modules before editing.
- Do not implement while essential requirements are materially ambiguous.
- Separate confirmed facts, assumptions, recommendations and open questions.
- Do not invent requirements, business rules or data relationships.
- Do not silently resolve consequential ambiguities; stop and ask the decision owner.

## Respect approved design

- Follow approved module boundaries, database relationships, API contracts and security boundaries.
- Do not silently alter approved architecture, data ownership, authentication boundaries or external dependencies.
- Explain the purpose and trade-offs of any new dependency.
- Obtain human approval before consequential architecture changes, destructive migrations or the decisions listed in `.architect/framework/core/approval-policy.md`.

## Implement and verify

- Implement the smallest coherent change within the approved scope.
- Validate the implementation against the approved requirements and acceptance criteria.
- Add or update tests for changed behaviour, edge cases and security boundaries.
- Run the relevant tests and checks, and report the exact commands and observed results.
- Never claim tests or validation passed unless they were actually run and observed.
- Report changed files, evidence, deviations and unresolved risks.
- Treat traceability links as declared relationships, not proof of semantic satisfaction or test execution. Never infer implementation progress from artifact presence or graph connectivity.
- Use `npx buildspec handoff` when a new agent briefing is useful. It creates a new file and refuses to overwrite an existing handoff; review its source references before use.

## Preserve user work

- Do not overwrite user customizations or unapproved local changes.
- Prefer additive, reviewable edits. If a file was customized, preserve it and explain the conflict.
- Keep documentation synchronized with approved changes.

## Escalation

Stop when requirements conflict, data ownership or trust boundaries change, a destructive migration is needed, or approved architecture cannot support the task without material change.
