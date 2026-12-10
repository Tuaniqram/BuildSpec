# Workflow 01 — Project Initialization

## Objective
Establish a trustworthy project baseline before requirements or implementation work begins.

## Inputs
- Existing repository and documentation, if any.
- Stakeholder-provided project idea, goals and known constraints.
- Project configuration and context files, when present.

## Procedure
1. Inspect the repository, existing code, documentation, package manifests and deployment configuration.
2. Identify whether this is a greenfield project or an existing system. Do not assume a rewrite.
3. Record the problem, intended users, desired outcomes and known non-goals.
4. Separate confirmed facts, assumptions, recommendations and unanswered questions.
5. Identify stakeholders, decision owners, external dependencies and constraints.
6. Create or update the .architect workspace without overwriting existing project material.
7. List the next decisions required to begin requirements discovery.

## Outputs
- Updated project configuration.
- Project context summary.
- Initial assumptions and open-questions register.
- Repository baseline and proposed next workflow.

## Approval gate
Ask the project owner to confirm the problem statement, intended users, scope boundaries and material constraints. Do not silently convert assumptions into requirements.

## Completion criteria
A new contributor can explain what the project is for, who it serves, what is known, what remains unknown and who can approve consequential decisions.

## BuildSpec checks
Run `npx buildspec doctor` to validate the workspace and `npx buildspec status` to see which artifacts exist.

These checks confirm structure only. They do not replace the approval gate.
