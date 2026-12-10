# Getting Started

## Requirements

- Node.js 22 or newer.
- A project directory where you can add files.
- A coding agent that can read repository instructions and Markdown files (optional, but recommended).

## 1. Install BuildSpec into a project

From the directory that will contain your project:

```bash
npx buildspec@latest init my-project
cd my-project
npx buildspec doctor
```

If you are already inside the project repository, initialize into the current directory:

```bash
npx buildspec@latest init .
npx buildspec doctor
```

The CLI adds:

- `AGENTS.md` and `CLAUDE.md` at the project root. `AGENTS.md` is the canonical agent instruction set.
- `.architect/project.yaml` and `.architect/PROJECT_CONTEXT.md`.
- `.architect/START_HERE.md` — a short, project-local orientation.
- Framework workflows, specialist guidance, templates, schemas and integration notes under `.architect/`.

Existing files are preserved. If a destination file already exists and differs from the incoming file, the CLI reports that it was preserved rather than overwriting it.

**Start with `.architect/START_HERE.md`.** It summarises the generated structure and a practical first-10-minutes flow.

## 2. Complete the project context

Edit `.architect/project.yaml` and `.architect/PROJECT_CONTEXT.md`.

Record:
- What problem the project solves and who experiences it.
- Intended outcomes and how success will be measured.
- Confirmed scope and explicit non-goals.
- Known technical, budget, timeline, hosting and privacy constraints.
- Facts, assumptions and open questions separately.
- Who owns product, architecture, security/data and deployment decisions.

Do not invent missing requirements. Leave unknowns visible for discovery.

## 3. Start with repository discovery

Ask your coding agent to inspect the existing repository before proposing implementation changes.

A useful first prompt:

```text
Read AGENTS.md, .architect/project.yaml and
.architect/PROJECT_CONTEXT.md. Follow
.architect/framework/workflows/01-initialize.md.

Inspect this repository before recommending changes. Summarize:
1. Existing architecture and important modules.
2. Current data stores, APIs and external integrations.
3. Build, test and deployment workflows.
4. Confirmed facts, assumptions and open questions.
5. Risks, constraints and decisions that need my approval.

Do not modify application code yet.
```

For a greenfield project, ask the agent to clarify the problem, users, outcomes and constraints before proposing a design.

## 4. Follow the lifecycle

Use the workflows in order when appropriate:

1. `01-initialize.md` — establish the project baseline.
2. `02-requirements.md` — define scope and testable requirements.
3. `03-architecture.md` — establish boundaries and architecture decisions.
4. `04-technical-design.md` — design data, APIs, security and infrastructure.
5. `05-validation.md` — validate consistency, risks and traceability.
6. `06-implementation-plan.md` — create bounded implementation tasks.
7. `07-ai-assisted-implementation.md` — implement approved tasks.
8. `08-audit.md` — compare implementation with approved artifacts.

The project may revisit earlier workflows when evidence changes. Do not treat the sequence as permission to skip approval gates.

## 5. Keep the workspace healthy

Run:

```bash
npx buildspec doctor
```

`doctor` diagnoses the workspace: it checks essential files and directories, flags empty critical files, verifies the workspace schema copy is valid JSON, validates `.architect/project.yaml` against the project schema, and runs deterministic architecture checks (stage-appropriate artifacts, unresolved decisions and broken references). It reports YAML syntax errors with line and column information and property-level validation errors. Each diagnostic has a severity (`ERROR`, `WARNING`, `INFO`) plus a suggested fix. Errors exit non-zero; warnings alone do not. Validation never modifies your files. See [Architecture validation](architecture-validation.md) for the checks and severities.

When adopting a newer BuildSpec release:

```bash
npx buildspec update
npx buildspec doctor
```

The update command adds missing files, refreshes framework files you never edited and preserves your customizations. Review upstream changes manually before replacing files you edited.

Only files under `.architect/framework/`, `templates/`, `schemas/` and `integrations/` are ever refreshed. `init` and `update` record what they installed in `.architect/.buildspec-installed.json`; commit that file. Workspaces created before 0.9.0 have no record, so their first `update` replaces nothing: files that already match are recorded, and files that differ beyond line endings stay as they are. To take a new version of such a file, delete it and run `update` again.

## Project intelligence commands (BuildSpec 0.5)

After you have created project artifacts, BuildSpec can inspect their explicit structure:

```bash
npx buildspec status
npx buildspec trace
npx buildspec map
npx buildspec handoff
```

- `status` inventories known workspace artifacts and declared ADR metadata.
- `trace` validates the optional traceability manifest and reports requirement and verification coverage. Use `--strict` to fail when required links are incomplete.
- `map` prints a deterministic architecture/traceability graph.
- `handoff` creates `.architect/implementation/HANDOFF.md` for a coding agent and replaces an existing generated handoff only with `--force`.

The manifest is optional. These commands never infer approvals, implementation progress, semantic requirement satisfaction, or test execution. See [Traceability](traceability.md), [Architecture map](architecture-map.md), [Implementation handoff](implementation-handoff.md), and [Project status](project-status.md).

## Existing repositories

Initialize BuildSpec in the repository root only after checking for existing `AGENTS.md`, `CLAUDE.md` or `.architect/` files. BuildSpec preserves existing files; compare and merge changes deliberately rather than overwriting local conventions.

## Next

- [Agent setup](agent-setup.md)
- [Templates](templates.md)
- [Architecture validation](architecture-validation.md)
- [Stack adoption guidance](stack-adoption.md)
- [Framework architecture](architecture.md)
- [Workflow reference](workflows.md)
