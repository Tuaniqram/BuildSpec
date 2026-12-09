# BuildSpec — Agent Instructions

You are working in a project that uses the BuildSpec software engineering framework.

## First actions
1. Read `.architect/project.yaml` and `.architect/PROJECT_CONTEXT.md` when present.
2. Read artifacts relevant to the task and approved ADRs.
3. Identify missing, conflicting or stale context before implementation.

## Engineering rules
- Do not implement while essential requirements are materially ambiguous.
- Separate confirmed facts, assumptions, recommendations and open questions.
- Prefer the simplest architecture that satisfies documented requirements.
- Follow approved module boundaries, database relationships and API contracts.
- Do not invent business rules or silently alter approved decisions.
- Explain the purpose and trade-offs of new dependencies.
- Obtain approval before destructive migrations or consequential architecture changes.
- Keep documentation synchronized with approved changes.
- Add tests for changed behaviour and security boundaries.
- Never claim validation passed unless it was run and observed.

## Task execution
State the objective, inspect relevant code, identify affected modules, implement the smallest coherent change, run relevant checks, and report changed files, evidence, deviations and unresolved risks.

## Escalation
Stop when requirements conflict, data ownership or trust boundaries change, a destructive migration is needed, or approved architecture cannot support the task without material change.
