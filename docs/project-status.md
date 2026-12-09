# Project Status

`buildspec status` creates a read-only inventory of a BuildSpec workspace.

## Usage

```sh
buildspec status
buildspec status ./my-project
buildspec status --format json
buildspec status ./my-project --format json
```

## What it reports

- Project name, stage, status, and configuration validity from `.architect/project.yaml`.
- Presence of known requirements, architecture, implementation, infrastructure, security, API, database, onboarding, and audit artifacts.
- Architecture Decision Records (ADRs), including only their explicitly declared status and approver.
- Diagnostics reused from the existing workspace doctor.

Missing optional artifacts are inventory information, not automatic failures. Existing required workspace checks remain visible through diagnostics.

## JSON output

JSON output has a top-level `schema_version: 1` and these properties:

- `project`: configured project metadata and configuration state.
- `workspace`: absolute workspace path and whether `.architect/` exists.
- `summary`: artifact counts and ADR counts grouped by declared status.
- `artifacts`: deterministic list of known artifact paths and found/missing state.
- `decisions`: deterministic ADR inventory.
- `diagnostics`: structured workspace diagnostics.

The JSON schema version is independent of the BuildSpec package version and project configuration schema version.

## Exit codes

- `0`: report generated and project configuration is valid or unavailable.
- `1`: project configuration is invalid or unreadable.

Warnings from existing doctor checks do not independently cause a non-zero status exit.

## Interpretation

Status is an inventory, not a progress tracker. A file being present does not prove that its requirements are complete, its decision is approved, its implementation exists, or its tests have passed. ADR status is reported exactly as declared; a missing status is shown as `unspecified`.
