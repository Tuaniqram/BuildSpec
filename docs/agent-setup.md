# Coding Agent Setup

BuildSpec keeps its engineering guidance in repository files so the workflow can be used with different coding agents and models.

## Canonical instructions

`AGENTS.md` at the repository root is the single source of truth. `CLAUDE.md` and the files under `.architect/integrations/` are short adapters that point to `AGENTS.md`; do not maintain divergent copies of the core rules.

## Shared setup

1. Initialize BuildSpec in the application repository:
   ```bash
   npx buildspec@latest init .
   ```
2. Open `.architect/START_HERE.md`, then review `AGENTS.md`, `.architect/project.yaml` and `.architect/PROJECT_CONTEXT.md`.
3. Tell the agent to read the project context and the workflow relevant to the current task.
4. Keep approved decisions and project-specific contracts in `.architect/`, not only in chat history.

## Entry points

| Agent | Entry point |
|---|---|
| Any Markdown-capable agent | `AGENTS.md` |
| Claude Code | `CLAUDE.md` → `AGENTS.md` |
| OpenCode | `AGENTS.md` (auto-discovered) |
| OpenAI Codex | `AGENTS.md` |
| Cursor | Cursor project rules → `AGENTS.md` |
| GitHub Copilot | `.github/copilot-instructions.md` → `AGENTS.md` |
| Generic | ask the agent to read `AGENTS.md` |

## Claude Code

The generated `CLAUDE.md` points to the canonical `AGENTS.md`. Ask Claude Code to read both the project context and the relevant workflow before making changes.

Suggested first prompt:

```text
Read CLAUDE.md, AGENTS.md, .architect/project.yaml and
.architect/PROJECT_CONTEXT.md. Follow the initialization workflow.
Inspect the existing repository and report its architecture, unknowns
and decisions requiring approval. Do not edit application code yet.
```

## OpenCode

OpenCode discovers `AGENTS.md` files in the project and combines global, project-root and nested scopes. The generated repository-root `AGENTS.md` is therefore the canonical BuildSpec instruction set for OpenCode; do not duplicate its rules.

If you need additional instruction files, use the `instructions` array in `opencode.jsonc`. In a directory without an `AGENTS.md`, OpenCode may fall back to `CLAUDE.md`. Instruction discovery and configuration options can change between versions, so verify against the OpenCode version you run.

## OpenAI Codex

Codex can use the repository-root `AGENTS.md` as its project instruction entry point. Keep it concise and reference the relevant `.architect/` artifacts.

Suggested first prompt:

```text
Follow AGENTS.md. Read the BuildSpec project context and initialization
workflow. Inspect before implementing. Return confirmed facts,
assumptions, open questions and approval requests first.
```

## Cursor

Point Cursor project rules at the canonical `AGENTS.md` and the approved `.architect/` artifacts. Avoid maintaining a second, divergent copy of the full framework. Verify the rule-file conventions supported by your installed Cursor version.

## GitHub Copilot

Point `.github/copilot-instructions.md` at `AGENTS.md` and the relevant `.architect/` artifacts. Keep instructions focused on how the repository should be understood and validated. Verify the instruction conventions supported by your installed GitHub Copilot version.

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

BuildSpec does not depend on a specific model, hosted service or autonomous agent runtime. Capabilities vary by agent and installed version.
