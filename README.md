# BuildSpec

**Build with a blueprint.**

BuildSpec is an open-source, architecture-first engineering framework for AI-assisted software development. It helps beginners, vibecoders and professional developers turn an idea into explicit requirements, approved architecture, technical contracts, implementation tasks and verifiable delivery.

> Think before you prompt. Architect before you build. Validate before you deploy.

## Why BuildSpec?

AI coding agents make implementation faster, but generated code is not automatically a coherent, secure or maintainable system. BuildSpec gives developers and coding agents a shared engineering process before and during implementation.

## Quick start

**Requirements:** Node.js 18 or newer.

Create a BuildSpec workspace in a new or existing project:

```bash
npx buildspec@latest init my-project
cd my-project
npx buildspec doctor
```

Then:

1. Open `.architect/START_HERE.md` for a short orientation.
2. Review `.architect/project.yaml` and `.architect/PROJECT_CONTEXT.md`.
3. Ask your coding agent to read the root `AGENTS.md`.
4. Ask it to follow `.architect/framework/workflows/01-initialize.md`.
5. Confirm the problem, users, scope and constraints before approving architecture or implementation.

For an existing repository, initialize in the repository root after reviewing the current files. BuildSpec adds missing files and preserves existing project customizations.

## Lifecycle

1. **Discover** — define users, outcomes, scope, constraints and unknowns.
2. **Specify** — create testable requirements and acceptance criteria.
3. **Architect** — define system boundaries, components and decisions.
4. **Design** — specify data, APIs, security and infrastructure.
5. **Validate** — check consistency, traceability and risks.
6. **Plan** — create bounded implementation tasks.
7. **Build** — implement against approved artifacts and test evidence.
8. **Audit** — compare the implementation with its intended design.

## Works with your coding agent

BuildSpec is model- and vendor-agnostic. It is designed to work with Claude Code, OpenCode, OpenAI Codex, Cursor, GitHub Copilot and other agents that can read repository instructions and Markdown files.

- `AGENTS.md` is the shared, canonical agent entry point.
- `CLAUDE.md` points Claude Code to the canonical instructions.
- `.architect/` contains project context, workflows, templates, schemas and integration guidance.

See [Agent setup](docs/agent-setup.md) for usage guidance.

## Works across technology stacks

BuildSpec does not prescribe a framework or force a particular architecture. Start with the actual constraints and use the stack-specific examples as adoption guides:

- [FastAPI service](examples/fastapi-service/README.md)
- [Django application](examples/django-application/README.md)
- [React frontend](examples/react-frontend/README.md)

For existing repositories, use [Stack adoption guidance](docs/stack-adoption.md).

## Project intelligence and traceability

BuildSpec 0.5.0 introduced deterministic project inventory and explicit traceability across requirements, architecture, implementation tasks and tests. The traceability manifest is optional; existing projects remain valid without it.

- `status` inventories known artifacts, ADR records and diagnostics without inferring implementation progress.
- `trace` validates manifest IDs and relationships, then reports requirement and verification coverage. Use `--strict` to fail on incomplete required links.
- `map` renders a deterministic architecture/traceability graph in text or JSON.
- `handoff` generates an evidence-linked implementation briefing for a coding agent and refuses to overwrite an existing handoff.
- `impact` identifies potentially related artifacts and shortest declared relationship paths before a change; connectivity is not proof of semantic impact.

See [Project status](docs/project-status.md), [Traceability](docs/traceability.md), [Architecture map](docs/architecture-map.md), [Change Impact Analysis](docs/impact-analysis.md), and [Implementation handoff](docs/implementation-handoff.md).

## CLI commands

```bash
npx buildspec init [directory]
npx buildspec doctor [directory]
npx buildspec update [directory]
npx buildspec status [directory] [--format text|json]
npx buildspec trace [directory] [--strict] [--format text|json]
npx buildspec map [directory] [--format text|json]
npx buildspec impact <artifact-id> [directory] [--format text|json]
npx buildspec handoff [directory] [--output path]
npx buildspec --version
```

- `init` adds the agent instructions and `.architect/` workspace without overwriting existing files.
- `doctor` diagnoses the workspace: it checks essential files and directories, validates `.architect/project.yaml` against the project schema, and runs deterministic architecture checks. It reports actionable errors, warnings and fixes (errors exit non-zero; warnings do not).
- `update` adds missing framework files while preserving customized files.
- `status` inventories project artifacts, decisions, and diagnostics; file presence is not progress evidence.
- `trace` validates the optional traceability manifest and calculates coverage from valid explicit relationships only.
- `map` shows the declared graph and connected groups; connectivity does not imply completion.
- `impact` shows artifacts structurally connected to a selected ID and their shortest relationship paths; it does not claim semantic impact. It requires a valid optional traceability manifest.
- `handoff` generates a new `.architect/implementation/HANDOFF.md` from validated configuration and explicit manifest records. It will not overwrite an existing file.

## Repository map

- `AGENTS.md`, `CLAUDE.md` — agent entry-point instructions.
- `framework/agents/` — specialist role specifications.
- `framework/core/` — orchestration and approval policy.
- `framework/rules/` — reusable engineering principles.
- `framework/workflows/` — lifecycle workflows.
- `templates/` — reusable project artifacts.
- `schemas/` — machine-readable project configuration and traceability schemas.
- `integrations/` — coding-agent adapters.
- `examples/` — illustrative stack adoption scenarios.
- `scripts/`, `tests/` — validation utilities and tests.
- `docs/` — product, workflow and command documentation, including [Change Impact Analysis](docs/impact-analysis.md).

## Human approval is intentional

BuildSpec requires human review for consequential decisions, including architecture style, data ownership and tenant boundaries, authentication boundaries, destructive migrations, privacy-sensitive or costly external services, and production deployment or recovery strategy.

Agents may investigate and recommend. They must not silently approve their own consequential decisions.

## Design principles

- Separate confirmed facts, assumptions, recommendations and open questions.
- Never invent requirements to fill gaps.
- Prefer the simplest design that satisfies documented needs.
- Treat approved artifacts as implementation constraints.
- Validate with evidence; never claim tests passed unless they ran.
- Keep the framework portable across models, tools and technology stacks.

## Project status

**Version 0.6.2 — first release published via npm Trusted Publishing (OIDC) with provenance; includes the 0.6.1 impact fix and release hardening; v0.6.0 added deterministic change impact analysis.** BuildSpec is an early open-source release; expect iteration on templates, workflows, schemas and integrations. It requires Node.js 18 or newer. It is engineering guidance, not a substitute for qualified security, legal or domain review.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Focus contributions on clarity, portability, testability and practical engineering value.

## License

MIT. See [LICENSE](LICENSE).
