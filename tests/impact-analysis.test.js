import test from "node:test";
import assert from "node:assert/strict";
import { buildImpactAnalysis } from "../cli/lib/impact-analysis.js";

function emptyManifest() {
  return {
    schema_version: 1,
    artifacts: { requirements: [], components: [], decisions: [], tasks: [], tests: [] },
    relationships: []
  };
}

function completeManifest() {
  const manifest = emptyManifest();
  manifest.artifacts.requirements.push(
    { id: "REQ-001", title: "Authentication", source: "requirements.md" },
    { id: "REQ-002", title: "Audit logging", source: "requirements.md" }
  );
  manifest.artifacts.components.push(
    { id: "COMP-001", title: "Authentication service", source: "architecture.md" },
    { id: "COMP-002", title: "Audit service", source: "architecture.md" }
  );
  manifest.artifacts.decisions.push({ id: "ADR-001", title: "Session strategy", source: "adr.md" });
  manifest.artifacts.tasks.push({ id: "TASK-001", title: "Implement login", source: "plan.md" });
  manifest.artifacts.tests.push({ id: "TEST-001", title: "Login test", source: "test.js" });
  manifest.relationships.push(
    { from: "REQ-001", to: "COMP-001", type: "satisfied_by" },
    { from: "REQ-002", to: "COMP-002", type: "satisfied_by" },
    { from: "COMP-001", to: "ADR-001", type: "governed_by" },
    { from: "COMP-001", to: "TASK-001", type: "implemented_by" },
    { from: "TASK-001", to: "TEST-001", type: "verified_by" }
  );
  return manifest;
}

test("impact analysis returns all reachable artifacts and shortest relationship paths", () => {
  const result = buildImpactAnalysis(completeManifest(), "COMP-001");
  assert.equal(result.manifest_status, "valid");
  assert.equal(result.summary.related_artifacts, 4);
  assert.equal(result.summary.maximum_distance, 2);
  assert.deepEqual(
    result.related_artifacts.map((artifact) => [artifact.id, artifact.distance]),
    [["ADR-001", 1], ["REQ-001", 1], ["TASK-001", 1], ["TEST-001", 2]]
  );
  assert.deepEqual(result.related_artifacts.find((item) => item.id === "REQ-001").path, [
    { from: "REQ-001", to: "COMP-001", type: "satisfied_by", traversal_direction: "reverse" }
  ]);
});

test("impact analysis traverses branches and returns one deterministic shortest path", () => {
  const manifest = completeManifest();
  manifest.artifacts.components.push({ id: "COMP-003", title: "Shared adapter", source: "architecture.md" });
  manifest.relationships.push(
    { from: "COMP-001", to: "COMP-003", type: "implemented_by" }
  );
  const first = buildImpactAnalysis(manifest, "COMP-001");
  const second = buildImpactAnalysis(manifest, "COMP-001");
  assert.deepEqual(first, second);
  assert.equal(first.related_artifacts.find((item) => item.id === "COMP-003").distance, 1);
});

test("cycles terminate and each artifact is returned once", () => {
  const manifest = emptyManifest();
  manifest.artifacts.components.push(
    { id: "COMP-001", title: "One", source: "one.md" },
    { id: "COMP-002", title: "Two", source: "two.md" }
  );
  manifest.artifacts.decisions.push({ id: "ADR-001", title: "Decision", source: "adr.md" });
  manifest.relationships.push(
    { from: "COMP-001", to: "ADR-001", type: "governed_by" },
    { from: "COMP-002", to: "ADR-001", type: "governed_by" }
  );
  const result = buildImpactAnalysis(manifest, "COMP-001");
  assert.deepEqual(result.related_artifacts.map((item) => item.id), ["ADR-001", "COMP-002"]);
  assert.equal(new Set(result.related_artifacts.map((item) => item.id)).size, 2);
});

test("isolated artifacts return a successful empty impact report", () => {
  const manifest = emptyManifest();
  manifest.artifacts.requirements.push({ id: "REQ-001", title: "Standalone", source: "prd.md" });
  const result = buildImpactAnalysis(manifest, "REQ-001");
  assert.equal(result.manifest_status, "valid");
  assert.equal(result.summary.isolated, true);
  assert.deepEqual(result.related_artifacts, []);
});

test("unknown artifact IDs return a stable error diagnostic", () => {
  const result = buildImpactAnalysis(completeManifest(), "REQ-404");
  assert.equal(result.manifest_status, "invalid");
  assert.equal(result.diagnostics.at(-1).code, "IMPACT_UNKNOWN_TARGET");
});

test("invalid relationship endpoints prevent impact analysis", () => {
  const manifest = completeManifest();
  manifest.relationships.push({ from: "REQ-001", to: "ADR-001", type: "satisfied_by" });
  const result = buildImpactAnalysis(manifest, "REQ-001");
  assert.equal(result.manifest_status, "invalid");
  assert.equal(result.summary.related_artifacts, 0);
  assert.ok(result.diagnostics.some((item) => item.code === "TRACE_INVALID_ENDPOINT_CATEGORY"));
});

test("artifact ordering is deterministic by distance and identifier", () => {
  const manifest = emptyManifest();
  manifest.artifacts.requirements.push(
    { id: "REQ-002", title: "Second", source: "b.md" },
    { id: "REQ-001", title: "First", source: "a.md" }
  );
  manifest.artifacts.components.push({ id: "COMP-001", title: "Component", source: "c.md" });
  manifest.relationships.push(
    { from: "REQ-002", to: "COMP-001", type: "satisfied_by" },
    { from: "REQ-001", to: "COMP-001", type: "satisfied_by" }
  );
  const result = buildImpactAnalysis(manifest, "COMP-001");
  assert.deepEqual(result.related_artifacts.map((item) => item.id), ["REQ-001", "REQ-002"]);
});
