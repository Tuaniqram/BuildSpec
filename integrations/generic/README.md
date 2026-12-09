# Generic Coding Agent Integration

Copy the repository-root `AGENTS.md` into your application repository. Keep the `.architect/` artifacts alongside application source.

Ask the agent to:
1. Read `AGENTS.md`.
2. Read project context and approved artifacts.
3. Follow the relevant BuildSpec workflow.
4. Implement only approved tasks.
5. Run checks and report evidence honestly.

This integration is tool-agnostic. Adapt the entry point to the instruction mechanism supported by your coding agent.
