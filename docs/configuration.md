# Configuration

`.architect/project.yaml` describes the project and its approved constraints. Keep it concise and safe to commit.

- Do not store credentials, tokens or secrets.
- Do not include unnecessary personal or sensitive data.
- Record unknown values as unknown or undecided rather than guessing.
- Keep consequential decisions in ADRs with status, rationale and owner.
- Run `npx buildspec doctor` to validate configuration against the schema bundled with the installed CLI. The workspace copy is checked for JSON integrity only.

## Version fields

Two independent versions are used:

- `schema_version` — the configuration schema contract. It defaults to `1` when omitted, so workspaces created by BuildSpec v0.3.0 remain valid. Unsupported values are rejected.
- `buildspec_version` — the BuildSpec release that created or last updated the workspace. It is informational and does not gate validation, so the CLI release and the schema contract can evolve independently.

New workspaces include `schema_version: 1`. Existing v0.3.0 workspaces do not need to be migrated.

## Validation

`npx buildspec doctor [directory]` diagnoses the workspace. It checks:

- the eight essential workspace files and their parent directories;
- that critical files are not empty, and that the workspace `.architect/schemas/project.schema.json` copy is valid JSON (integrity only);
- `.architect/project.yaml` against the schema bundled with the installed CLI (JSON Schema Draft 2020-12);
- local references between required artifacts. This scan is conservative: it ignores fenced code blocks, external URLs, anchors and placeholders, and reports missing targets as warnings only.

Every diagnostic includes a severity (`ERROR`, `WARNING` or `INFO`), the affected file or configuration property, what is wrong, why it matters and a suggested fix.

Exit codes:

- `0` — no errors. Warnings and informational messages do not fail the run.
- non-zero — one or more errors (missing files or directories, empty critical files, an invalid workspace schema copy, or invalid configuration).

`--format json` prints a report with `schema_version: 1`, `report_type: "doctor"`, `workspace`, `configuration` (`valid`, `invalid` or `not_checked`), `summary`, `checks`, `required_files`, `diagnostics` and `has_errors`. Exit codes match text output. Usage errors go to stderr.

`doctor` is read-only. It never rewrites configuration or documentation, and invalid YAML is reported rather than replaced with defaults. A legacy v0.3.0 configuration without `schema_version` remains valid and is reported as `INFO` only; BuildSpec never migrates it automatically.

The schema bundled with the installed CLI is authoritative. The copy at `.architect/schemas/project.schema.json` is checked for JSON integrity but is not used to validate configuration.
