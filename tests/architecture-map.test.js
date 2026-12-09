import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stringify } from "yaml";
import { buildArchitectureMap, findConnectedComponents } from "../cli/lib/architecture-map.js";
import { TRACEABILITY_MANIFEST_PATH } from "../cli/lib/traceability-loader.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "cli", "buildspec.js");

function emptyManifest() {
  return {
    schema_version: 1,
    artifacts: { requirements: [], components: [], decisions: [], tasks: [], tests: [] },
    relationships: []
  };
}

async function workspace() {
  const target = await mkdtemp(path.join(os.tmpdir(), "buildspec-map-"));
  execFileSync(process.execPath, [CLI, "init", target]);
  return target;
}

async function writeAt(target, relative, content = "# Artifact\n") {
  const absolute = path.join(target, relative);
  await mkdir(path.dirname(absolute), { recursive: true });
  await writeFile(absolute, content, "utf8");
}

async function writeManifest(target, manifest) {
  await writeAt(target, TRACEABILITY_MANIFEST_PATH, stringify(manifest));
}

async function graphFixture(target) {
  const manifest = emptyManifest();
  const sources = [
    [".architect/requirements/PRD.md", "REQ-001"],
    [".architect/architecture/ARCHITECTURE.md", "COMP-001"],
    [".architect/decisions/ADR-001.md", "ADR-001"],
    [".architect/implementation/IMPLEMENTATION_PLAN.md", "TASK-001"],
    ["tests/auth.test.js", "TEST-001"]
  ];
  for (const [source] of sources) await writeAt(target, source);
  manifest.artifacts.requirements.push({ id: "REQ-001", title: "Authentication", source: sources[0][0] });
  manifest.artifacts.components.push({ id: "COMP-001", title: "Auth service", source: sources[1][0] });
  manifest.artifacts.decisions.push({ id: "ADR-001", title: "Session decision", source: sources[2][0] });
  manifest.artifacts.tasks.push({ id: "TASK-001", title: "Login task", source: sources[3][0] });
  manifest.artifacts.tests.push({ id: "TEST-001", title: "Login test", source: sources[4][0] });
  manifest.relationships.push(
    { from: "REQ-001", to: "COMP-001", type: "satisfied_by" },
    { from: "COMP-001", to: "ADR-001", type: "governed_by" },
    { from: "COMP-001", to: "TASK-001", type: "implemented_by" },
    { from: "TASK-001", to: "TEST-001", type: "verified_by" }
  );
  await writeManifest(target, manifest);
  return manifest;
}

test("architecture map includes every artifact and only valid relationships", () => {
  const manifest = emptyManifest();
  manifest.artifacts.requirements.push({ id: "REQ-001", title: "Requirement", source: "req.md" });
  manifest.artifacts.components.push({ id: "COMP-001", title: "Component", source: "comp.md" });
  manifest.artifacts.decisions.push({ id: "ADR-001", title: "Decision", source: "adr.md" });
  manifest.relationships.push(
    { from: "REQ-001", to: "COMP-001", type: "satisfied_by" },
    { from: "REQ-001", to: "ADR-001", type: "satisfied_by" }
  );
  const result = buildArchitectureMap(manifest);
  assert.equal(result.graph.nodes.length, 3);
  assert.equal(result.graph.edges.length, 1);
  assert.equal(result.has_errors, true);
  assert.equal(result.graph.connected_components.length, 2);
  assert.deepEqual(result.graph.nodes.map((node) => node.id), ["ADR-001", "COMP-001", "REQ-001"]);
});

test("connected-component traversal handles cycles and includes isolated nodes", () => {
  const nodes = ["A", "B", "C", "D"].map((id) => ({ id }));
  const edges = [
    { from: "A", to: "B" },
    { from: "B", to: "C" },
    { from: "C", to: "A" }
  ];
  assert.deepEqual(findConnectedComponents(nodes, edges), [["A", "B", "C"], ["D"]]);
});

test("architecture map output is deterministic", () => {
  const manifest = emptyManifest();
  manifest.artifacts.requirements.push({ id: "REQ-002", title: "Second", source: "b.md" });
  manifest.artifacts.requirements.push({ id: "REQ-001", title: "First", source: "a.md" });
  const first = buildArchitectureMap(manifest);
  const second = buildArchitectureMap(manifest);
  assert.deepEqual(first, second);
  assert.deepEqual(first.graph.connected_components.map((group) => group.nodes), [["REQ-001"], ["REQ-002"]]);
});

test("map command reports an unconfigured manifest without failing", async () => {
  const target = await workspace();
  try {
    const result = spawnSync(process.execPath, [CLI, "map", target], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Manifest: missing/);
    assert.match(result.stdout, /Traceability is optional/);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("map command emits a stable JSON graph for a valid manifest", async () => {
  const target = await workspace();
  try {
    await graphFixture(target);
    const result = spawnSync(process.execPath, [CLI, "map", target, "--format", "json"], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.manifest_status, "valid");
    assert.equal(report.graph.nodes.length, 5);
    assert.equal(report.graph.edges.length, 4);
    assert.equal(report.graph.connected_components.length, 1);
    assert.deepEqual(report.graph.connected_components[0].nodes, ["ADR-001", "COMP-001", "REQ-001", "TASK-001", "TEST-001"]);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("map command fails for invalid manifest and invalid options", async () => {
  const target = await workspace();
  try {
    await writeAt(target, TRACEABILITY_MANIFEST_PATH, "schema_version: 1\nartifacts: {}\nrelationships: []\n");
    const invalid = spawnSync(process.execPath, [CLI, "map", target, "--format", "json"], { encoding: "utf8" });
    assert.equal(invalid.status, 1);
    assert.equal(JSON.parse(invalid.stdout).manifest_status, "invalid");
    const usage = spawnSync(process.execPath, [CLI, "map", target, "--bad"], { encoding: "utf8" });
    assert.equal(usage.status, 1);
    assert.match(usage.stderr, /Unknown map option/);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});
