# OpenCode

OpenCode discovers `AGENTS.md` files in the project and combines them (global, project root and nested scopes). The generated repository-root `AGENTS.md` is therefore the canonical BuildSpec instruction set for OpenCode; do not duplicate its rules in a separate file.

- Keep BuildSpec rules in `AGENTS.md`.
- Keep project-specific artifacts in `.architect/`, and name the exact files a task needs.
- To add extra instruction files, use the `instructions` array in `opencode.jsonc` rather than copying the core rules.
- In a directory without an `AGENTS.md`, OpenCode may fall back to `CLAUDE.md`. The root `AGENTS.md` remains canonical.

Instruction discovery and configuration options can change between OpenCode versions. Verify behavior against the version you have installed; this integration does not assume optional features are available.
