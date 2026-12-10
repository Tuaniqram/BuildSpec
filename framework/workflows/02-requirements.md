# Workflow 02 — Requirements Discovery

## Objective
Turn the confirmed project need into clear, testable and prioritized requirements.

## Inputs
- Approved project context.
- Stakeholder interviews, notes or source documents.
- Existing system behaviour and constraints.

## Procedure
1. Identify user groups, stakeholders and their goals.
2. Capture functional requirements as observable system behaviours.
3. Capture non-functional requirements, including security, privacy, performance, accessibility, reliability and maintainability where relevant.
4. Define scope inclusions, exclusions and explicit non-goals.
5. Write user stories or use cases with measurable acceptance criteria.
6. Record business rules, edge cases, dependencies and failure scenarios.
7. Trace each requirement to its source and classify its status: confirmed, assumed, proposed or unresolved.
8. Prioritize requirements and identify conflicts or dependencies.

## Outputs
- Product requirements document.
- User stories/use cases and acceptance criteria.
- Scope and non-goals.
- Requirements traceability and open-questions register.

## Approval gate
The project owner or authorized stakeholder approves scope, priorities and acceptance criteria. Resolve conflicting requirements before architecture is treated as final.

## Completion criteria
Each in-scope requirement is understandable, testable and traceable to a stakeholder need or documented constraint.

## BuildSpec checks
Number requirements `REQ-001` onward and set `project.stage` in `.architect/project.yaml`. Run `npx buildspec doctor`.

These checks confirm structure only. They do not replace the approval gate.
