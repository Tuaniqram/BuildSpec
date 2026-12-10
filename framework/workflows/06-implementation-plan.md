# Workflow 06 — Implementation Planning

## Objective
Convert approved design into small, testable and dependency-aware delivery tasks.

## Inputs
- Approved requirements, architecture and technical contracts.
- Validation findings and accepted risks.
- Repository structure and current implementation state.

## Procedure
1. Divide work into milestones, vertical slices or bounded technical tasks.
2. Map each task to requirement IDs, components and relevant design artifacts.
3. Define dependencies, expected files/modules and integration points.
4. Specify acceptance criteria and required tests for each task.
5. Identify migration, security, data-loss and deployment risks.
6. Sequence tasks to deliver useful increments and reduce integration risk.
7. Mark tasks blocked by unresolved decisions or missing access.
8. Obtain approval for scope changes that materially affect cost or delivery.

## Outputs
- Prioritized implementation plan.
- Task dependencies and acceptance criteria.
- Test strategy and delivery checkpoints.
- Explicit blockers and risks.

## Approval gate
The project owner approves material scope, sequencing or cost changes. Tasks must not silently expand approved requirements.

## Completion criteria
Each task is independently understandable, verifiable and traceable to an approved requirement or technical decision.

## BuildSpec checks
To track coverage, copy `.architect/templates/project/traceability.yaml` to `.architect/traceability/traceability.yaml`, record the requirements, components, decisions, tasks and tests, then run `npx buildspec trace --strict`.

These checks confirm structure only. They do not replace the approval gate.
