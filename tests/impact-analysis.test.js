import test from "node:test";
import assert from "node:assert/strict";
import { buildImpactAnalysis } from "../cli/lib/impact-analysis.js";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stringify } from "yaml";
import { TRACEABILITY_MANIFEST_PATH } from "../cli/lib/traceability-loader.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "cli", "buildspec.js");

async function createWorkspace() {
  const target = await mkdtemp(path.join(os.tmpdir(), "buildspec-impact-"));
  execFileSync(process.execPath, [CLI, "init", target]);
  return target;
}

async function writeWorkspaceFile(target, relative, content = "# Artifact\n") {
  const absolute = path.join(target, relative);
  await mkdir(path.dirname(absolute), { recursive: true });
  await writeFile(absolute, content, "utf8");
}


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
  assert.equal(result.status, "ok");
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
  manifest.artifacts.requirements.push({ id: "REQ-003", title: "Shared service boundary", source: "requirements.md" });
  manifest.artifacts.components.push({ id: "COMP-003", title: "Shared adapter", source: "architecture.md" });
  manifest.relationships.push(
    { from: "REQ-003", to: "COMP-001", type: "satisfied_by" },
    { from: "REQ-003", to: "COMP-003", type: "satisfied_by" }
  );
  const first = buildImpactAnalysis(manifest, "COMP-001");
  const second = buildImpactAnalysis(manifest, "COMP-001");
  assert.deepEqual(first, second);
  assert.equal(first.related_artifacts.find((item) => item.id === "COMP-003").distance, 2);
});

test("cycles terminate and each artifact is returned once", () => {
  const manifest = emptyManifest();
  manifest.artifacts.requirements.push(
    { id: "REQ-001", title: "One", source: "one.md" },
    { id: "REQ-002", title: "Two", source: "two.md" }
  );
  manifest.artifacts.components.push(
    { id: "COMP-001", title: "One", source: "component-one.md" },
    { id: "COMP-002", title: "Two", source: "component-two.md" }
  );
  manifest.relationships.push(
    { from: "REQ-001", to: "COMP-001", type: "satisfied_by" },
    { from: "REQ-001", to: "COMP-002", type: "satisfied_by" },
    { from: "REQ-002", to: "COMP-001", type: "satisfied_by" },
    { from: "REQ-002", to: "COMP-002", type: "satisfied_by" }
  );
  const result = buildImpactAnalysis(manifest, "COMP-001");
  assert.deepEqual(result.related_artifacts.map((item) => item.id), ["REQ-001", "REQ-002", "COMP-002"]);
  assert.equal(new Set(result.related_artifacts.map((item) => item.id)).size, 3);
  const secondComponent = result.related_artifacts.find((item) => item.id === "COMP-002");
  assert.equal(secondComponent.distance, 2);
  assert.deepEqual(secondComponent.path, [
    { from: "REQ-001", to: "COMP-001", type: "satisfied_by", traversal_direction: "reverse" },
    { from: "REQ-001", to: "COMP-002", type: "satisfied_by", traversal_direction: "forward" }
  ]);
});

test("isolated artifacts return a successful empty impact report", () => {
  const manifest = emptyManifest();
  manifest.artifacts.requirements.push({ id: "REQ-001", title: "Standalone", source: "prd.md" });
  const result = buildImpactAnalysis(manifest, "REQ-001");
  assert.equal(result.manifest_status, "valid");
  assert.equal(result.status, "isolated");
  assert.equal(result.summary.isolated, true);
  assert.deepEqual(result.related_artifacts, []);
});

test("unknown artifact IDs keep the manifest valid and report an unknown target", () => {
  const result = buildImpactAnalysis(completeManifest(), "REQ-404");
  assert.equal(result.manifest_status, "valid");
  assert.equal(result.status, "unknown_target");
  assert.equal(result.target, null);
  assert.equal(result.diagnostics.at(-1).code, "IMPACT_UNKNOWN_TARGET");
});

test("invalid relationship endpoints prevent impact analysis", () => {
  const manifest = completeManifest();
  manifest.relationships.push({ from: "REQ-001", to: "ADR-001", type: "satisfied_by" });
  const result = buildImpactAnalysis(manifest, "REQ-001");
  assert.equal(result.manifest_status, "invalid");
  assert.equal(result.status, "manifest_invalid");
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

test("impact CLI emits valid JSON for a configured workspace", async () => {
  const target = await createWorkspace();
  try {
    await writeWorkspaceFile(target, ".architect/requirements/PRD.md");
    await writeWorkspaceFile(target, ".architect/architecture/ARCHITECTURE.md");
    const manifest = emptyManifest();
    manifest.artifacts.requirements.push({ id: "REQ-001", title: "Authentication", source: ".architect/requirements/PRD.md" });
    manifest.artifacts.components.push({ id: "COMP-001", title: "Auth service", source: ".architect/architecture/ARCHITECTURE.md" });
    manifest.relationships.push({ from: "REQ-001", to: "COMP-001", type: "satisfied_by" });
    await writeWorkspaceFile(target, TRACEABILITY_MANIFEST_PATH, stringify(manifest));

    const result = spawnSync(process.execPath, [CLI, "impact", "COMP-001", target, "--format", "json"], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.report_type, "impact");
    assert.equal(report.status, "ok");
    assert.equal(report.target.id, "COMP-001");
    assert.equal(report.related_artifacts[0].id, "REQ-001");
    assert.equal(report.related_artifacts[0].path[0].traversal_direction, "reverse");
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("impact CLI reports a missing manifest as parseable JSON and exits non-zero", async () => {
  const target = await createWorkspace();
  try {
    const result = spawnSync(process.execPath, [CLI, "impact", "REQ-001", target, "--format", "json"], { encoding: "utf8" });
    assert.equal(result.status, 1);
    const report = JSON.parse(result.stdout);
    assert.equal(report.status, "manifest_missing");
    assert.equal(report.manifest_status, "missing");
    assert.match(report.error, /requires the optional traceability manifest/);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("impact CLI rejects unknown IDs and invalid options", async () => {
  const target = await createWorkspace();
  try {
    await writeWorkspaceFile(target, ".architect/requirements/PRD.md");
    const manifest = emptyManifest();
    manifest.artifacts.requirements.push({ id: "REQ-001", title: "Authentication", source: ".architect/requirements/PRD.md" });
    await writeWorkspaceFile(target, TRACEABILITY_MANIFEST_PATH, stringify(manifest));

    const unknown = spawnSync(process.execPath, [CLI, "impact", "REQ-404", target, "--format", "json"], { encoding: "utf8" });
    assert.equal(unknown.status, 1);
    const report = JSON.parse(unknown.stdout);
    assert.equal(report.manifest_status, "valid");
    assert.equal(report.status, "unknown_target");
    assert.equal(report.diagnostics.at(-1).code, "IMPACT_UNKNOWN_TARGET");

    const invalidOption = spawnSync(process.execPath, [CLI, "impact", "REQ-001", target, "--bad"], { encoding: "utf8" });
    assert.equal(invalidOption.status, 1);
    assert.match(invalidOption.stderr, /Unknown impact option/);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("impact CLI text output reports an unknown target without claiming an invalid manifest", async () => {
  const target = await createWorkspace();
  try {
    await writeWorkspaceFile(target, ".architect/requirements/PRD.md");
    const manifest = emptyManifest();
    manifest.artifacts.requirements.push({ id: "REQ-001", title: "Authentication", source: ".architect/requirements/PRD.md" });
    await writeWorkspaceFile(target, TRACEABILITY_MANIFEST_PATH, stringify(manifest));

    const unknown = spawnSync(process.execPath, [CLI, "impact", "REQ-404", target], { encoding: "utf8" });
    assert.equal(unknown.status, 1);
    assert.match(unknown.stdout, /Target: not found/);
    assert.doesNotMatch(unknown.stdout, /Manifest: invalid/);
    assert.match(unknown.stdout, /IMPACT_UNKNOWN_TARGET/);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});
