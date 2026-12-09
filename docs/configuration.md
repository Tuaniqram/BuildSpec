# Configuration

`.architect/project.yaml` describes the project and its approved constraints. Keep it concise and safe to commit.

- Do not store credentials, tokens or secrets.
- Do not include unnecessary personal or sensitive data.
- Record unknown values as unknown or undecided rather than guessing.
- Keep consequential decisions in ADRs with status, rationale and owner.
- Validate configuration against `schemas/project.schema.json`.

## Version fields

Two independent versions are used:

- `schema_version` — the configuration schema contract. It defaults to `1` when omitted, so workspaces created by BuildSpec v0.3.0 remain valid. Unsupported values are rejected.
- `buildspec_version` — the BuildSpec release that created or last updated the workspace. It is informational and does not gate validation, so the CLI release and the schema contract can evolve independently.

New workspaces include `schema_version: 1`. Existing v0.3.0 workspaces do not need to be migrated.

## Validation

`npx buildspec doctor [directory]` checks the eight essential workspace files and validates `.architect/project.yaml` against the bundled schema (JSON Schema Draft 2020-12). Validation is read-only: the CLI never rewrites or "repairs" your configuration, and invalid YAML is reported rather than replaced with defaults.

Errors name the file, the property path and, for YAML syntax errors, the line and column. For example, `doctor` reports `project.stage: must be one of ...` or `.architect/project.yaml:4:11: ...`. `doctor` exits with status `1` on any missing file or invalid configuration.
