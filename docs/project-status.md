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
- Presence of known requirements, architecture, implementation, infrastructure, security, API, database, onboarding, and audit artifacts. External symlink targets are reported as unsafe rather than read.
- Architecture Decision Records (ADRs), including only their explicitly declared status and approver.
- Diagnostics reused from the existing workspace doctor.

Missing optional artifacts are inventory information, not automatic failures. Existing required workspace checks remain visible through diagnostics.

## JSON output

JSON output has a top-level `schema_version: 1` and these properties:

- `project`: configured project metadata and configuration state.
- `workspace`: absolute workspace path and whether `.architect/` exists.
- `summary`: artifact counts (including `artifacts_unsafe`) and ADR counts grouped by declared status.
- `artifacts`: deterministic list of known artifact paths and found/missing/unsafe state.
- `decisions`: deterministic ADR inventory.
- `diagnostics`: structured workspace diagnostics.

The JSON schema version is independent of the BuildSpec package version and project configuration schema version.

## Exit codes

- `0`: report generated and project configuration is valid or unavailable.
- `1`: project configuration is invalid or unreadable.

Warnings and workspace-boundary diagnostics do not independently change the status exit code; invalid or unreadable project configuration does.

## Interpretation

Status is an inventory, not a progress tracker. A file being present does not prove that its requirements are complete, its decision is approved, its implementation exists, or its tests have passed. ADR status is reported exactly as declared; a missing status is shown as `unspecified`.


## Filesystem boundary

Workspace reads and directory scans resolve canonical paths before access. A symbolic link is permitted only when its target remains inside the canonical workspace root. Paths that resolve outside the workspace are not read or enumerated and are reported as unsafe/error diagnostics where discovered. This is a best-effort check and does not protect against a concurrent process changing filesystem links between validation and access.
