# Traceability Manifest

BuildSpec's traceability manifest is an optional, deterministic index of engineering artifacts and their explicitly declared relationships.

Default workspace path:

`.architect/traceability/traceability.yaml`

A starter file is provided at `templates/project/traceability.yaml`. The manifest is optional; existing projects do not need it to use `init`, `update`, or `doctor`.

## Minimal manifest

```yaml
schema_version: 1

artifacts:
  requirements: []
  components: []
  decisions: []
  tasks: []
  tests: []

relationships: []
```

Every category is present even when it has no entries. This keeps the manifest shape predictable and makes empty categories explicit.

## Artifact records

Each record requires:

- `id`: stable, category-specific identifier.
- `title`: short human-readable name.
- `source`: path to an existing regular file, relative to the workspace root.
- `anchor`: optional human-readable heading or source location. `trace` checks it for Markdown sources (see [Anchor checks](#anchor-checks)).

| Category | Identifier format | Example |
|---|---|---|
| Requirements | `REQ-NNN` | `REQ-001` |
| Components | `COMP-NNN` | `COMP-001` |
| Decisions | `ADR-NNN` | `ADR-001` |
| Tasks | `TASK-NNN` | `TASK-001` |
| Tests | `TEST-NNN` | `TEST-001` |

Use at least three digits. IDs are intended to remain stable when titles or source documents change. BuildSpec does not generate or silently rewrite IDs.

## Relationships

Only these directed relationship types are defined in schema version 1:

| Type | From | To | Meaning |
|---|---|---|---|
| `satisfied_by` | REQ | COMP | A component is declared to address a requirement. |
| `governed_by` | COMP | ADR | A decision record governs a component. |
| `implemented_by` | COMP | TASK | A task is declared to implement part of a component. |
| `verified_by` | TASK | TEST | A test artifact is declared to verify a task. |

Relationships are explicit. BuildSpec does not infer links from Markdown wording, filenames, or proximity.

## Example

```yaml
schema_version: 1
artifacts:
  requirements:
    - id: REQ-001
      title: User authentication
      source: .architect/requirements/PRD.md
      anchor: User Authentication
  components:
    - id: COMP-001
      title: Authentication service
      source: .architect/architecture/ARCHITECTURE.md
  decisions:
    - id: ADR-001
      title: Session-based authentication
      source: .architect/decisions/ADR-001.md
  tasks:
    - id: TASK-001
      title: Implement login endpoint
      source: .architect/implementation/IMPLEMENTATION_PLAN.md
  tests:
    - id: TEST-001
      title: Login integration test
      source: tests/authentication.test.js
relationships:
  - from: REQ-001
    to: COMP-001
    type: satisfied_by
  - from: COMP-001
    to: ADR-001
    type: governed_by
  - from: COMP-001
    to: TASK-001
    type: implemented_by
  - from: TASK-001
    to: TEST-001
    type: verified_by
```

The example assumes the referenced source files exist in the workspace. Replace the example records with real project artifacts before validating it.

## Validation rules

The schema validator checks the manifest's structure, required fields, category-specific ID format, and allowed relationship types.

The loader also checks that each `source`:

- Is a normalized workspace-root-relative POSIX path.
- Is not absolute and contains no parent-directory traversal.
- Resolves to an existing regular file.
- Does not resolve through a symbolic link to a location outside the workspace.

A symbolic link whose canonical target remains inside the workspace is allowed. The filesystem containment check is best-effort and is not a race-proof sandbox against concurrent filesystem mutation.

Schema version 1 is independent of the BuildSpec package version and `.architect/project.yaml` configuration schema version.

## Anchor checks

For `.md` and `.markdown` sources, `trace` looks for the anchor among the document's heading text, GitHub-style heading slugs, `{#custom}` IDs and HTML `id`/`name` attributes. Matching ignores case and leading `#` characters (quote such values in YAML). Headings inside fenced code blocks do not count. Anchors on other file types are not checked.

An unmatched anchor is a `TRACE_UNKNOWN_ANCHOR` warning. The JSON report counts these in `anchors_unresolved`.

## Content checks

After validating a manifest, `trace` compares it with the documents:

| Code | Warns when | Fails `--strict` |
|---|---|---|
| `TRACE_UNDECLARED_REQUIREMENT` | A `REQ-` ID is declared in a requirements document but not in the manifest | Yes |
| `TRACE_EMPTY_SOURCE` | An artifact's source file is empty | No |
| `TRACE_INACTIVE_DECISION` | A component is `governed_by` a rejected, superseded or deprecated decision | No |

Requirements documents are `.architect/requirements/PRD.md`, `USER_STORIES.md` and the Markdown sources of manifest requirements. An ID counts as declared when it opens a heading, list item, table row or bold line; IDs mentioned in prose and in fenced code do not. The JSON report counts omissions in `requirements_undeclared`. Requirements numbered another way, such as `FR-001`, are not detected.

## Interpretation

A manifest link is a traceability claim recorded by the project team, not proof of semantic correctness. A `satisfied_by` link does not prove that a requirement is fully satisfied. A `verified_by` link does not prove that a test was executed or passed. Those distinctions are preserved in traceability reports.


## Trace command

Use the deterministic validator after adding a manifest:

```sh
buildspec trace
buildspec trace ./my-project
buildspec trace --format json
buildspec trace --strict
```

The command validates manifest structure and source files, then checks globally unique IDs, relationship endpoints, endpoint categories, and duplicate links. It reports valid declared relationships only.

Requirement coverage is:

`requirements with at least one valid satisfied_by link / total requirements × 100`

Verification coverage is:

`tasks with at least one valid verified_by link / total tasks × 100`

Broken relationships never count toward coverage. An empty category is `N/A`, not 100%. Components without implementation tasks and tasks without test links are also reported.

Normal mode exits non-zero for manifest or relationship errors. Incomplete links are warnings and do not fail normal mode. `--strict` additionally exits non-zero when any requirement lacks a valid component link, any task lacks a valid test link, any Markdown anchor is unresolved, any requirement is omitted from the manifest, or there is no manifest. An absent manifest is reported as not configured. It exits successfully in normal mode because traceability is optional, and fails with `--strict`.

A directory that does not exist is an error. A directory without `.architect/` produces a note on stderr naming the nearest workspace above it; BuildSpec does not switch to it.

JSON output uses top-level `schema_version: 1` for the report contract and `manifest_schema_version` for the manifest contract. Coverage is a structural measure of explicit links; it does not prove semantic satisfaction, implementation completion, or test execution.
