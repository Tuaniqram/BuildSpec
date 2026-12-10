# Changelog

## 0.9.0 — Adoption and upgrades

- **Breaking:** require Node.js 22 or newer. Node 18 and 20 are past end of life.
- **Behavior change:** `update` now replaces files under `.architect/framework/`, `templates/`, `schemas/` and `integrations/` that you never edited. Edited files and project files are still preserved.
- `init` and `update` record installed files in `.architect/.buildspec-installed.json`. Workspaces created earlier have nothing replaced on their first update.
- Line-ending differences no longer report a file as modified.
- `doctor` warns when `AGENTS.md` never points to `.architect/`.
- Decision records may use bold fields such as `**Status:** accepted`. Fields inside fenced code are ignored.
- `--help` works on every command, and `handoff --force` regenerates a generated handoff.
- Workflows name the BuildSpec checks to run.
- CI tests Node 22 and 24 on Linux and Windows.

## 0.8.0 — No false passes

- **Behavior change:** `trace --strict` now fails when there is no traceability manifest.
- **Behavior change:** `status`, `trace`, `map`, `impact` and `handoff` fail on a directory that does not exist.
- A directory without `.architect/` now produces a note on stderr naming the nearest workspace above it.
- `trace` warns about requirements declared in requirements documents but missing from the manifest, empty artifact sources, and components governed by rejected, superseded or deprecated decisions. The JSON report adds `requirements_undeclared`.
- **Behavior change:** `trace --strict` fails on requirements missing from the manifest.
- The PRD template numbers requirements `REQ-001`, matching the manifest. Existing workspaces keep their copy of the template.
- Schema versions are unchanged. No new dependencies or migrations.

## 0.7.0 — Stricter CLI for automation

- Fix `init`, `doctor` and `update` treating an option as a directory name: `buildspec init --help` created a workspace in a folder named `--help`. `--help`/`-h` now print help.
- **Behavior change:** these three commands now exit 1 on unknown options or extra arguments, which were previously ignored or used as the directory.
- Add `buildspec doctor --format json` with a versioned report. Text output and exit codes are unchanged.
- `trace` now checks `anchor` values on Markdown sources and reports `TRACE_UNKNOWN_ANCHOR` warnings; the JSON report adds `anchors_unresolved`.
- **Behavior change:** `trace --strict` now exits non-zero for an unresolved anchor. Normal mode does not.
- Manifest and project schema versions are unchanged. No new dependencies or migrations.

## 0.6.2 — Trusted publishing release

- First release published through npm Trusted Publishing (OIDC) with provenance after validating the publisher connection.
- Includes all 0.6.1 changes. No runtime or CLI behavior changes.

## 0.6.1 — Correct unknown-target impact status

- Fix `buildspec impact`: an unknown artifact ID now reports `status: "unknown_target"` with `manifest_status: "valid"` instead of falsely labelling the manifest invalid. Text output prints `Target: not found`; JSON adds an explicit `status` field (`ok`, `isolated`, `unknown_target`, `manifest_missing`, `manifest_invalid`) while exit codes are unchanged.
- Harden release: `prepublishOnly` and `npm run verify` run Node tests, Python tests, framework validation and `npm pack --dry-run`; add a tag-triggered provenance publish workflow and Dependabot; pin runtime dependencies.
- Publish releases through npm Trusted Publishing (OIDC) with provenance; upgrade npm in the release workflow (required for trusted publishing) and remove long-lived token authentication.
- Revalidate framework structure: the validator now requires the impact modules, docs and tests.

## 0.6.0 — Change impact analysis

- Add `buildspec impact <artifact-id> [directory] [--format text|json]` to inspect artifacts structurally connected to a selected artifact.
- Use deterministic breadth-first search to report shortest relationship paths, declared relationship types and forward/reverse traversal direction.
- Support text and JSON reports, branches, cycles, isolated artifacts, and explicit errors for missing/invalid manifests or unknown IDs.
- Keep impact analysis read-only and evidence-based: connectivity is not proof of semantic impact, approval, implementation progress or test completion.
- Preserve traceability manifest schema version 1, existing workspace compatibility and the optional-manifest behavior of all other commands. No new runtime dependencies or migrations.

## 0.5.1 — Release alignment

- Align the npm package contents with the latest merged `main` branch, including the PR #15 documentation, onboarding and packaging safeguards.
- Synchronize package, lockfile, CLI-generated project metadata and release version files at `0.5.1`.
- Preserve the v0.5.0 feature set and existing workspace/schema compatibility; no new CLI behavior or schema migration is introduced.


## 0.5.0 — Project intelligence and traceability

### Project inventory
- Add `buildspec status` with deterministic text and versioned JSON output.
- Inventory known project artifacts and ADR metadata without inferring implementation progress.
- Reuse workspace diagnostics and report unsafe external artifact paths.

### Traceability
- Add an optional v1 YAML traceability manifest and JSON Schema.
- Define stable artifact identifiers for requirements (`REQ`), components (`COMP`), decisions (`ADR`), tasks (`TASK`) and tests (`TEST`).
- Define explicit `satisfied_by`, `governed_by`, `implemented_by` and `verified_by` relationships.
- Add `buildspec trace` with global ID checks, endpoint/category validation, duplicate-link detection, requirement coverage and verification coverage.
- Add `--strict` mode for incomplete requirement or verification links.
- Keep empty coverage denominators as `N/A`; invalid links never count.

### Architecture map and agent handoff
- Add `buildspec map` with deterministic graph nodes, valid relationship edges, connected groups and JSON output.
- Add `buildspec handoff` to generate an evidence-linked implementation briefing for coding agents.
- Include only ADRs with explicitly accepted status and a recorded approver in the approved-decision section.
- Refuse to overwrite existing handoff files and constrain output paths to the workspace.

### Safety and compatibility
- Centralize canonical workspace path checks for reads and directory scans.
- Reject paths and symbolic links that resolve outside the workspace; allow links whose targets remain inside.
- Keep traceability optional and preserve compatibility with 0.3.0 and 0.4.0 workspaces.
- Add regression tests for symlink containment, traceability validation, graph traversal, handoff generation and packed-package smoke tests.

### Known limitations
- Traceability coverage measures declared structural links, not semantic requirement satisfaction.
- A test artifact link does not prove that a test ran or passed.
- Filesystem containment is best-effort and does not protect against concurrent filesystem mutation (TOCTOU).
- Anchor existence is not validated.

## 0.4.0 — Configuration validation, diagnostics, onboarding and architecture validation

### Architecture validation (PR 4)
- Add deterministic architecture diagnostics to `doctor`: stage-appropriate artifact completeness, conditional data/API/security/deployment artifacts driven by explicit configuration, unresolved `decisions.architecture_style` (ERROR at architecture stage or later), and decision-record checks.
- Add a minimal ADR template and validate only existing `.architect/decisions/ADR-*.md` files (proposed/awaiting approval, accepted without approver or rationale, missing superseded references). BuildSpec never approves decisions.
- Extend the conservative reference scan to architecture artifacts and check `PROJECT_CONTEXT.md` against `project.yaml` for explicitly defined name/stage mismatches. These findings are warnings.
- Preserve configuration validation, workspace-integrity checks, severity model, exit codes and v0.3.0 compatibility.

### Onboarding and agent instructions (PR 3)
- Add `.architect/START_HERE.md`, a concise generated onboarding guide, and surface it from `init` output.
- Strengthen the canonical `AGENTS.md` (requirements before implementation, human approval, validation against acceptance criteria, test evidence, preserving user customizations); keep `CLAUDE.md` and integration guides as pointers to it instead of duplicated rules.
- Add OpenCode integration guidance and list OpenCode in agent setup and the README, without overclaiming capabilities.
- Fix contradictory or stale guidance: the generic integration no longer says to copy `AGENTS.md`, `WORKSPACE.md` no longer says to create `.architect/`, and configuration/publishing docs clarify schema authority and version bumping.
- Add a templates index and onboarding tests. `START_HERE.md` remains optional for `doctor`; the eight required-file checks are unchanged.

### Doctor diagnostics (PR 2)
- Upgrade `doctor` into a read-only workspace diagnostic report with severity levels (`ERROR`, `WARNING`, `INFO`), affected file/property, explanation and suggested fix for every diagnostic.
- Add file-integrity checks for essential directories, missing/empty critical files, and the workspace schema copy's JSON integrity (distinct from configuration validation against the bundled schema).
- Add a conservative artifact-reference scan that reports missing local targets as warnings, ignoring fenced code blocks, external URLs, anchors and placeholders.
- Keep exit codes error-based: warnings and legacy informational messages do not fail the run; all eight required-file checks and PR 1 configuration validation are preserved.
- Report legacy v0.3.0 configurations lacking `schema_version` as `INFO` only, without modifying or migrating them.

### Configuration validation (PR 1)
- `doctor` now parses `.architect/project.yaml` and validates it against the project schema (JSON Schema Draft 2020-12), reporting YAML syntax errors with file, line and column information and property-level validation errors.
- Separate the configuration schema contract version (`schema_version`, default `1`) from the BuildSpec release version (`buildspec_version`, now a semantic-version pattern rather than a fixed `0.3.0` constant).
- Keep existing v0.3.0 workspaces valid: `schema_version` is optional and omitted legacy files validate against schema version 1.
- Never rewrite or default invalid configuration; validation is read-only and `doctor` exits non-zero on invalid configuration while retaining all eight required-file checks.
- Add `yaml` and `ajv` runtime dependencies for safe YAML parsing and schema validation.

### Compatibility and migration
- No migration is required. Workspaces created by v0.3.0 remain valid: `schema_version` is optional (default `1`) and `buildspec_version` is informational.
- `npx buildspec update` adds new files without overwriting existing customizations.
- Adds runtime dependencies `yaml` and `ajv` (installed automatically with the package).

### Breaking changes
- None identified. The configuration schema contract version remains `1`; `schema_version` and existing configuration files are unchanged.

### Known limitations
- Architecture validation is deterministic and structural. It does not prove semantic correctness or verify that technical contracts match the implementation.
- Conditional architecture artifact checks are driven by explicit configuration values and may produce non-fatal warnings.
- Decision-record checks apply only to existing `.architect/decisions/ADR-*.md` files that use the documented ADR format.

## 0.3.0 — Developer experience and adoption guides
- Align the GitHub source package name with the public unscoped npm package, `buildspec`.
- Improve CLI help and first-run guidance with explicit next steps.
- Expand onboarding documentation with a ready-to-use repository discovery prompt.
- Add FastAPI, Django and React adoption examples without prescribing a universal architecture.
- Add stack adoption and coding-agent setup guides.
- Update release validation for the unscoped npm package and v0.3.0 metadata.

## 0.2.0 — CLI preview and release hardening
- Add the Node.js CLI with `init`, `doctor`, `update` and version commands.
- Make initialization and updates merge missing files without overwriting project customizations.
- Validate workspace essentials and keep release version metadata synchronized.
- Add automated CLI behaviour tests and Node.js CI validation.
- Prepare npm packaging and clean-project smoke tests.

## 0.1.0 — Foundation
- Establish architecture-first engineering philosophy.
- Add engineering principles and human approval policy.
- Define project workspace and configuration.
- Add specialist agent specifications and lifecycle workflows.
- Add reusable project artifact templates and configuration schema.
- Add coding-agent integration guidance and validation utilities.
