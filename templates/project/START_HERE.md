# Start Here

BuildSpec is an architecture-first engineering framework for AI-assisted development. It helps you define requirements and architecture before a coding agent writes code.

This is a short orientation. The full reference lives in `.architect/framework/` and the online docs.

## What BuildSpec generated

- `AGENTS.md`, `CLAUDE.md` — agent entry points at the repository root. `AGENTS.md` is canonical.
- `.architect/project.yaml` — machine-readable settings: name, stage, constraints and governance.
- `.architect/PROJECT_CONTEXT.md` — the project narrative: problem, users, scope and constraints.
- `.architect/framework/` — lifecycle workflows, specialist guidance and rules.
- `.architect/templates/` — reusable engineering artifacts.
- `.architect/schemas/` — project configuration and traceability schemas.
- `.architect/templates/project/traceability.yaml` — optional starter manifest; it is not activated automatically.
- `.architect/integrations/` — setup notes for coding agents.
- `.architect/START_HERE.md` — this guide.

## First 10 minutes

1. Open `.architect/project.yaml` and set `project.name`, `project.purpose`, `project.stage` and any known constraints. Leave unknowns as `unknown` or `undecided`.
2. Fill in `.architect/PROJECT_CONTEXT.md` with confirmed information. Separate facts, assumptions and open questions.
3. Run `npx buildspec doctor` to validate the workspace, then `npx buildspec status` to inventory the project.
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

## Optional traceability

When your project has stable requirements, components, decisions, implementation tasks and tests, you can opt into explicit traceability:

1. Copy `.architect/templates/project/traceability.yaml` to `.architect/traceability/traceability.yaml`.
2. Add artifact records with stable IDs and workspace-root-relative source paths.
3. Add explicit relationships only when the team has established them.
4. Run `npx buildspec trace`; in CI use `--strict`, which fails on a missing manifest, incomplete requirement or verification links, unresolved anchors and requirements the manifest omits.
5. Run `npx buildspec map` to inspect the declared graph.

The manifest is optional. Do not create artificial records just to make coverage appear complete. A link is not proof that a requirement is satisfied or a test has passed.

## Agent handoff

Run `npx buildspec handoff` to create `.architect/implementation/HANDOFF.md`. The command preserves existing handoff files and requires a different `--output` path when one already exists. Review the generated source references and approval distinctions before giving it to an agent.

## Use a coding agent

- Ask the agent to read `AGENTS.md` and the relevant `.architect/` artifacts before editing.
- Give one bounded task with acceptance criteria and the exact context files.
- Require evidence: the commands run and the results observed.
- See `.architect/integrations/` for agent-specific setup.

## Validate

`npx buildspec doctor` checks required files and directories, workspace schema integrity, configuration validity and broken local references. `npx buildspec status` inventories project artifacts; `trace`, `map`, and `handoff` operate on the optional manifest. Fix doctor errors first; warnings do not fail the run.

## Next

- Requirements: `.architect/framework/workflows/02-requirements.md`
- Architecture: `.architect/framework/workflows/03-architecture.md`
- Full documentation: https://github.com/Tuaniqram/BuildSpec/tree/main/docs
