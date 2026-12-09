# BuildSpec

**Build with a blueprint.**

BuildSpec is an open-source, architecture-first engineering framework for AI-assisted software development. It helps beginners, vibecoders and professional developers turn an idea into explicit requirements, approved architecture, technical contracts, implementation tasks and verifiable delivery.

> Think before you prompt. Architect before you build. Validate before you deploy.

## Why BuildSpec?

AI coding agents make implementation faster, but generated code is not automatically a coherent, secure or maintainable system. BuildSpec gives developers and coding agents a shared engineering process before and during implementation.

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

BuildSpec is model- and vendor-agnostic. It is designed to work with Claude Code, OpenAI Codex, Cursor, GitHub Copilot and other agents that can read repository instructions and Markdown files.

## Repository map

- `AGENTS.md`, `CLAUDE.md` — agent entry-point instructions.
- `framework/agents/` — specialist role specifications.
- `framework/core/` — orchestration and approval policy.
- `framework/rules/` — reusable engineering principles.
- `framework/workflows/` — lifecycle workflows.
- `templates/` — reusable project artifacts.
- `schemas/` — machine-readable configuration schema.
- `integrations/` — coding-agent adapters.
- `examples/` — illustrative project material.
- `scripts/`, `tests/` — validation utilities and tests.

## CLI preview (npm publication pending)

BuildSpec 0.2.0 includes a Node.js 18+ CLI with `init`, `doctor` and `update`. The npm package has **not yet been published**, so this command is not available from the npm registry yet:

```bash
npx @tuaniqram/buildspec init my-project
```

To try the CLI from a local clone:

```bash
git clone https://github.com/Tuaniqram/BuildSpec.git
cd BuildSpec
node cli/buildspec.js init ../my-project
node cli/buildspec.js doctor ../my-project
```

The CLI adds missing files and preserves existing project customizations. Run `node cli/buildspec.js update ../my-project` to add newly available framework files. See [npm publishing instructions](docs/npm-publishing.md) for the release process.

## Quick start

1. Run the CLI `init` command or manually copy the agent instructions and framework artifacts into your application repository.
2. Review `.architect/project.yaml` and `.architect/PROJECT_CONTEXT.md`.
3. With the CLI workspace, follow `.architect/framework/workflows/01-initialize.md`. With a manual root-level copy, follow `framework/workflows/01-initialize.md`.
4. Resolve material requirements before approving architecture or implementation.

Start with [Getting Started](docs/getting-started.md), then read the [Framework Philosophy](docs/philosophy.md).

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

**Version 0.2.0 — CLI preview.** The CLI is included in the repository, but npm publication is pending. The framework remains an early release; expect iteration on templates, workflows, schemas and integrations. It is engineering guidance, not a substitute for qualified security, legal or domain review.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Focus contributions on clarity, portability, testability and practical engineering value.

## License

MIT. See [LICENSE](LICENSE).
