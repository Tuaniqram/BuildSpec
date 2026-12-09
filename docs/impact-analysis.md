# Change Impact Analysis

`buildspec impact` inspects the traceability artifacts structurally connected to one selected artifact.

## Usage

```sh
buildspec impact REQ-001
buildspec impact COMP-001 ./my-project
buildspec impact ADR-001 --format json
buildspec impact TASK-001 ./my-project --format json
```

The selected artifact ID is required. The workspace directory defaults to the current working directory. Output defaults to text; JSON output is available with `--format json`.

## What it reports

- The selected artifact and its source document.
- Every other artifact in the same weakly connected component of the declared traceability graph.
- The shortest relationship path from the selected artifact to each related artifact.
- The declared relationship direction and whether traversal followed it forward or in reverse.
- Relationship distance and a deterministic summary.
- Existing non-fatal traceability diagnostics.

The command uses breadth-first search. It returns each artifact once, handles cycles, includes all reachable artifact categories, and orders results deterministically by distance and artifact ID. When multiple shortest paths exist, one deterministic path is returned.

## Interpretation

Impact analysis follows explicit relationships in `.architect/traceability/traceability.yaml`. It can traverse a relationship in either direction because a change to either endpoint may warrant reviewing the other endpoint.

A connected artifact is **potentially related**, not automatically affected. Connectivity does not prove semantic impact, approval, implementation progress, or test completion. A test relationship does not prove that a test ran or passed. Human review determines which connected artifacts actually need changes.

## Manifest requirement

The traceability manifest remains optional for BuildSpec generally. The `impact` command requires a valid manifest because it has no source of declared relationships otherwise.

- Missing manifest: clear error and non-zero exit code (`status: "manifest_missing"`).
- Invalid manifest or invalid relationship: diagnostics and non-zero exit code (`status: "manifest_invalid"`).
- Unknown artifact ID: a `Target: not found` error and non-zero exit code (`status: "unknown_target"`). The manifest itself remains **valid**; only the requested ID is unknown.
- Isolated artifact: successful report with zero related artifacts (`status: "isolated"`).
- Successful analysis: `status: "ok"`.

Other commands continue to work when the optional manifest is absent.

## JSON output

The report has a top-level `schema_version: 1` and `report_type: "impact"`. It includes:

- `status`: one of `ok`, `isolated`, `unknown_target`, `manifest_missing`, `manifest_invalid`.
- `manifest_status`: `valid`, `missing`, or `invalid` — the state of the manifest itself, independent of the target lookup.
- `target`, `summary`, `related_artifacts`, `diagnostics`, and explicit `limitations`.

`manifest_status` describes the manifest. A valid manifest with an unknown target reports `manifest_status: "valid"` and `status: "unknown_target"`, so consumers must not treat every non-`ok` status as a broken manifest. The report schema version is independent of the package and manifest versions.

## Safety and compatibility

Impact analysis is read-only. It does not edit project files, infer missing relationships, inspect Git diffs, scan source-code dependencies, call an LLM, access the network, or require a new runtime dependency. Existing v0.5.1 workspaces and manifest schema version 1 remain compatible.
