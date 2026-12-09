# Changelog

## Unreleased — 0.4.0 (development)

### Configuration validation (PR 1)
- `doctor` now parses `.architect/project.yaml` and validates it against the project schema (JSON Schema Draft 2020-12), reporting YAML syntax errors with file, line and column information and property-level validation errors.
- Separate the configuration schema contract version (`schema_version`, default `1`) from the BuildSpec release version (`buildspec_version`, now a semantic-version pattern rather than a fixed `0.3.0` constant).
- Keep existing v0.3.0 workspaces valid: `schema_version` is optional and omitted legacy files validate against schema version 1.
- Never rewrite or default invalid configuration; validation is read-only and `doctor` exits non-zero on invalid configuration while retaining all eight required-file checks.
- Add `yaml` and `ajv` runtime dependencies for safe YAML parsing and schema validation.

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
