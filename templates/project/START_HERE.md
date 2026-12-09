# Start Here

BuildSpec is an architecture-first engineering framework for AI-assisted development. It helps you define requirements and architecture before a coding agent writes code.

This is a short orientation. The full reference lives in `.architect/framework/` and the online docs.

## What BuildSpec generated

- `AGENTS.md`, `CLAUDE.md` — agent entry points at the repository root. `AGENTS.md` is canonical.
- `.architect/project.yaml` — machine-readable settings: name, stage, constraints and governance.
- `.architect/PROJECT_CONTEXT.md` — the project narrative: problem, users, scope and constraints.
- `.architect/framework/` — lifecycle workflows, specialist guidance and rules.
- `.architect/templates/` — reusable artifacts for requirements, architecture, data, API, security, infrastructure, implementation and audits.
- `.architect/schemas/` — configuration schema.
- `.architect/integrations/` — setup notes for coding agents.
- `.architect/START_HERE.md` — this guide.

## First 10 minutes

1. Open `.architect/project.yaml` and set `project.name`, `project.purpose`, `project.stage` and any known constraints. Leave unknowns as `unknown` or `undecided`.
2. Fill in `.architect/PROJECT_CONTEXT.md` with confirmed information. Separate facts, assumptions and open questions.
3. Run `npx buildspec doctor` to validate the workspace.
4. Ask your coding agent to read `AGENTS.md` and follow `.architect/framework/workflows/01-initialize.md`.

Do not invent requirements. "Unknown" is a valid answer during discovery.

## Describe your project requirement

Capture:
- The problem and the intended outcome.
- Users and stakeholders.
- In-scope and out-of-scope work.
- Constraints: budget, timeline, hosting, technology and privacy.
- What is confirmed, assumed or still unknown.

## Start architecture planning

Once the problem and constraints are clear, follow:
1. `.architect/framework/workflows/02-requirements.md` — testable requirements.
2. `.architect/framework/workflows/03-architecture.md` — boundaries and architecture decisions.
3. `.architect/framework/workflows/04-technical-design.md` — data, API, security and deployment contracts.

Consequential decisions require human approval. See `.architect/framework/core/approval-policy.md`.

## Use a coding agent

- Ask the agent to read `AGENTS.md` and the relevant `.architect/` artifacts before editing.
- Give one bounded task with acceptance criteria and the exact context files.
- Require evidence: the commands run and the results observed.
- See `.architect/integrations/` for agent-specific setup notes.

## Validate

`npx buildspec doctor` checks required files and directories, workspace schema integrity, configuration validity and broken local references. Fix errors first; warnings do not fail the run.

## Next

- Requirements: `.architect/framework/workflows/02-requirements.md`
- Architecture: `.architect/framework/workflows/03-architecture.md`
- Full documentation: https://github.com/Tuaniqram/BuildSpec/tree/main/docs
