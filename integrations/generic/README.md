# Generic Coding Agent Integration

The generated repository-root `AGENTS.md` is the canonical instruction set. Do not create a second copy of the core rules; point your agent at `AGENTS.md` and keep project artifacts in `.architect/`.

Ask the agent to:
1. Read `AGENTS.md`.
2. Read `.architect/project.yaml`, `.architect/PROJECT_CONTEXT.md` and the approved artifacts relevant to the task.
3. Follow the relevant BuildSpec workflow under `.architect/framework/workflows/`.
4. Implement only approved tasks and preserve user customizations.
5. Run checks and report actual evidence and remaining risks.

Adapt the entry point to the instruction mechanism supported by your coding agent. Capabilities vary by tool and installed version.
