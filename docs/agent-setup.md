# Coding Agent Setup

BuildSpec keeps its engineering guidance in repository files so the workflow can be used with different coding agents and models.

## Shared setup

1. Initialize BuildSpec in the application repository:
   ```bash
   npx buildspec@latest init .
   ```
2. Review `AGENTS.md`, `.architect/project.yaml` and `.architect/PROJECT_CONTEXT.md`.
3. Tell the agent to read the project context and the workflow relevant to the current task.
4. Keep approved decisions and project-specific contracts in `.architect/`, not only in chat history.

## Claude Code

The generated `CLAUDE.md` points to the canonical `AGENTS.md`. Ask Claude Code to read both the project context and the relevant workflow before making changes.

Suggested first prompt:

```text
Read CLAUDE.md, AGENTS.md, .architect/project.yaml and
.architect/PROJECT_CONTEXT.md. Follow the initialization workflow.
Inspect the existing repository and report its architecture, unknowns
and decisions requiring approval. Do not edit application code yet.
```

## OpenAI Codex

Codex can use the repository-root `AGENTS.md` as its project instruction entry point. Keep it concise and refer to the canonical `.architect/` artifacts.

Suggested first prompt:

```text
Follow AGENTS.md. Read the BuildSpec project context and initialization
workflow. Inspect before implementing. Return confirmed facts,
assumptions, open questions and approval requests first.
```

## Cursor

Use the repository instruction mechanism supported by your installed Cursor version to reference the canonical BuildSpec rules. Avoid maintaining a second, divergent copy of the full framework. Keep project-specific constraints in `.architect/`.

## GitHub Copilot

Use the repository instruction mechanism supported by your installed GitHub Copilot version to point contributors to `AGENTS.md` and the relevant `.architect/` artifacts. Keep instructions focused on how the repository should be understood and validated.

## Generic agents

If an agent can read Markdown files, ask it to read `AGENTS.md`, project context and the workflow relevant to the task. Include explicit acceptance criteria and ask it to report test evidence.

## Task prompt pattern

```text
Objective: [one bounded outcome]

Read AGENTS.md and the relevant approved artifacts in .architect/.
Relevant context: [exact file paths]
Constraints: [must-preserve rules]
Acceptance criteria:
- [observable result]
- [tests or evidence required]

Do not expand scope or change consequential approved decisions silently.
If requirements conflict or a material decision is missing, stop and ask.
```

BuildSpec does not depend on a specific model, hosted service or autonomous agent runtime.
