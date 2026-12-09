# Getting Started

## Bring BuildSpec into a project

### Using the CLI from a local clone

The npm package is not published yet. Until publication, run the CLI from a clone:

```bash
git clone https://github.com/Tuaniqram/BuildSpec.git
cd BuildSpec
node cli/buildspec.js init ../my-project
node cli/buildspec.js doctor ../my-project
```

The CLI installs agent entry-point files at the project root and framework artifacts under `.architect/`. Start by reviewing:

- `.architect/project.yaml`
- `.architect/PROJECT_CONTEXT.md`
- `.architect/framework/workflows/01-initialize.md`
- `.architect/integrations/`

### Manual setup

1. Copy the repository-root `AGENTS.md` into your application repository.
2. Copy `CLAUDE.md` if using Claude Code.
3. Copy `framework/`, `templates/`, `schemas/` and `integrations/` into a project workspace.
4. Create `.architect/project.yaml` and `.architect/PROJECT_CONTEXT.md` from the project templates.
5. Record the project purpose, stakeholders, known constraints and current stage.
6. Follow the initialization workflow before requirements discovery.

## Existing repositories

Ask the agent to inspect the existing codebase and documentation first. BuildSpec should be introduced without overwriting project files or assuming that a greenfield architecture is appropriate.

## Working with a coding agent

1. Ask the agent to read the root `AGENTS.md` (and `CLAUDE.md` where applicable).
2. Ask it to read `.architect/project.yaml` and `.architect/PROJECT_CONTEXT.md`.
3. Ask it to follow `.architect/framework/workflows/01-initialize.md` when using the CLI workspace.
4. Resolve material requirements before approving architecture or implementation.
5. Keep confirmed facts, assumptions and open questions separate.
6. Require evidence for validation claims and human approval for consequential decisions.
