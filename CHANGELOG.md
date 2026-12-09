# Changelog

## 0.5.0 — Project intelligence, traceability and agent handoff

### Project inventory and status
- Add `buildspec status [directory] [--format text|json]` to inventory project identity, stage, known artifacts, ADR metadata and workspace diagnostics.
- Keep file presence separate from implementation progress; status never infers completion.

### Traceability manifest and validation
- Add an optional, versioned `.architect/traceability/traceability.yaml` manifest with stable artifact IDs and explicit requirement, component, decision, task and test relationships.
- Validate YAML/schema, unique IDs, relationship endpoint categories, duplicate links, source files and workspace-contained paths.
- Add `buildspec trace` with human and JSON reports, requirement/verification coverage, stable diagnostics and `--strict` mode.
- Invalid links do not count toward coverage; empty categories are N/A. Coverage measures declared links, not semantic satisfaction or test outcomes.

### Architecture map
- Add `buildspec map` to render a deterministic in-memory graph from valid declared relationships.
- Include isolated nodes and weakly connected groups; iterative traversal handles cycles.
- Provide text and JSON output without a database, hosted service or browser runtime.

### Agent implementation handoff
- Add `buildspec handoff` to generate an evidence-linked Markdown briefing from validated configuration and explicit manifest records.
- Separate accepted ADRs with an explicit approver from decisions requiring review.
- Refuse to overwrite existing files and reject unsafe output paths.
- Keep source documents authoritative; never invent requirements, approvals, progress or test results.

### Filesystem safety and compatibility
- Bound workspace reads to the canonical workspace root and reject symlink escapes.
- Keep the traceability manifest optional; existing v0.3.0 and v0.4.0 workspaces remain valid without it.
- No project configuration schema migration, database, hosted LLM, vector store or mandatory network service.

### Known limitations
- Traceability and graph output are deterministic structural views; they do not prove semantic correctness or implementation completeness.
- The handoff approval convention requires ADR source metadata with `Status: accepted` and a non-empty `Approver`.
- Workspace canonical-path checks are best-effort and do not defend against concurrent filesystem mutation (TOCTOU).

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
