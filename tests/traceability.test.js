import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stringify } from "yaml";
import { analyzeTraceability } from "../cli/lib/traceability-engine.js";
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
  const target = await mkdtemp(path.join(os.tmpdir(), "buildspec-trace-"));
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

async function completeFixture(target) {
  await writeAt(target, ".architect/requirements/PRD.md");
  await writeAt(target, ".architect/architecture/ARCHITECTURE.md");
  await writeAt(target, ".architect/decisions/ADR-001.md");
  await writeAt(target, ".architect/implementation/IMPLEMENTATION_PLAN.md");
  await writeAt(target, "tests/authentication.test.js");
  const manifest = emptyManifest();
  manifest.artifacts.requirements.push({ id: "REQ-001", title: "Authentication", source: ".architect/requirements/PRD.md" });
  manifest.artifacts.components.push({ id: "COMP-001", title: "Auth service", source: ".architect/architecture/ARCHITECTURE.md" });
  manifest.artifacts.decisions.push({ id: "ADR-001", title: "Use sessions", source: ".architect/decisions/ADR-001.md" });
  manifest.artifacts.tasks.push({ id: "TASK-001", title: "Implement login", source: ".architect/implementation/IMPLEMENTATION_PLAN.md" });
  manifest.artifacts.tests.push({ id: "TEST-001", title: "Login integration", source: "tests/authentication.test.js" });
  manifest.relationships.push(
    { from: "REQ-001", to: "COMP-001", type: "satisfied_by" },
    { from: "COMP-001", to: "ADR-001", type: "governed_by" },
    { from: "COMP-001", to: "TASK-001", type: "implemented_by" },
    { from: "TASK-001", to: "TEST-001", type: "verified_by" }
  );
  await writeManifest(target, manifest);
  return manifest;
}

test("traceability engine validates all four relationship types and calculates coverage", () => {
  const manifest = emptyManifest();
  manifest.artifacts.requirements.push({ id: "REQ-001", title: "Auth", source: "prd.md" });
  manifest.artifacts.components.push({ id: "COMP-001", title: "Auth component", source: "architecture.md" });
  manifest.artifacts.decisions.push({ id: "ADR-001", title: "Sessions", source: "adr.md" });
  manifest.artifacts.tasks.push({ id: "TASK-001", title: "Build login", source: "plan.md" });
  manifest.artifacts.tests.push({ id: "TEST-001", title: "Login test", source: "test.js" });
  manifest.relationships = [
    { from: "REQ-001", to: "COMP-001", type: "satisfied_by" },
    { from: "COMP-001", to: "ADR-001", type: "governed_by" },
    { from: "COMP-001", to: "TASK-001", type: "implemented_by" },
    { from: "TASK-001", to: "TEST-001", type: "verified_by" }
  ];
  const result = analyzeTraceability(manifest);
  assert.equal(result.has_errors, false);
  assert.equal(result.summary.relationships_valid, 4);
  assert.equal(result.coverage.requirements.percentage, 100);
  assert.equal(result.coverage.verification.percentage, 100);
  assert.equal(result.incomplete, false);
});

test("empty traceability categories report N/A rather than 100 percent", () => {
  const result = analyzeTraceability(emptyManifest());
  assert.equal(result.coverage.requirements.percentage, null);
  assert.equal(result.coverage.verification.percentage, null);
  assert.equal(result.incomplete, false);
});

test("unknown endpoints, wrong endpoint categories, duplicate IDs and duplicate links are errors", () => {
  const manifest = emptyManifest();
  manifest.artifacts.requirements.push(
    { id: "REQ-001", title: "One", source: "one.md" },
    { id: "REQ-001", title: "Duplicate", source: "two.md" },
    { id: "REQ-002", title: "Unique requirement", source: "three.md" }
  );
  manifest.artifacts.components.push({ id: "COMP-001", title: "Component", source: "component.md" });
  manifest.artifacts.tasks.push({ id: "TASK-001", title: "Task", source: "task.md" });
  manifest.relationships = [
    { from: "REQ-001", to: "COMP-001", type: "satisfied_by" },
    { from: "REQ-404", to: "COMP-001", type: "satisfied_by" },
    { from: "REQ-002", to: "TASK-001", type: "satisfied_by" },
    { from: "REQ-001", to: "COMP-001", type: "satisfied_by" }
  ];
  const result = analyzeTraceability(manifest);
  const codes = result.diagnostics.map((item) => item.code);
  assert.ok(codes.includes("TRACE_DUPLICATE_ID"));
  assert.ok(codes.includes("TRACE_AMBIGUOUS_ARTIFACT"));
  assert.ok(codes.includes("TRACE_UNKNOWN_ARTIFACT"));
  assert.ok(codes.includes("TRACE_INVALID_ENDPOINT_CATEGORY"));
  assert.ok(codes.includes("TRACE_DUPLICATE_RELATIONSHIP"));
  assert.equal(result.coverage.requirements.linked, 0);
  assert.equal(result.has_errors, true);
});

test("unlinked requirements, components and tasks produce warnings without claiming completion", () => {
  const manifest = emptyManifest();
  manifest.artifacts.requirements.push({ id: "REQ-001", title: "Auth", source: "prd.md" });
  manifest.artifacts.components.push({ id: "COMP-001", title: "Auth", source: "architecture.md" });
  manifest.artifacts.tasks.push({ id: "TASK-001", title: "Login", source: "plan.md" });
  const result = analyzeTraceability(manifest);
  assert.equal(result.has_errors, false);
  assert.equal(result.incomplete, true);
  assert.equal(result.coverage.requirements.percentage, 0);
  assert.equal(result.coverage.verification.percentage, 0);
  assert.deepEqual(
    result.diagnostics.map((item) => item.code).sort(),
    ["TRACE_COMPONENT_WITHOUT_TASK", "TRACE_TASK_WITHOUT_TEST", "TRACE_UNLINKED_REQUIREMENT"].sort()
  );
});

test("trace command reports an unconfigured manifest without failing", async () => {
  const target = await workspace();
  try {
    const result = spawnSync(process.execPath, [CLI, "trace", target], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Manifest: missing/);
    assert.match(result.stdout, /Traceability is optional/);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("trace command produces human and JSON reports for a complete manifest", async () => {
  const target = await workspace();
  try {
    await completeFixture(target);
    const textResult = spawnSync(process.execPath, [CLI, "trace", target], { encoding: "utf8" });
    assert.equal(textResult.status, 0, textResult.stdout + textResult.stderr);
    assert.match(textResult.stdout, /Requirements: 100.0%/);
    assert.match(textResult.stdout, /Verification: 100.0%/);

    const jsonResult = spawnSync(process.execPath, [CLI, "trace", target, "--format", "json"], { encoding: "utf8" });
    assert.equal(jsonResult.status, 0, jsonResult.stdout + jsonResult.stderr);
    const report = JSON.parse(jsonResult.stdout);
    assert.equal(report.schema_version, 1);
    assert.equal(report.manifest_status, "valid");
    assert.equal(report.summary.relationships_valid, 4);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("trace strict mode fails for incomplete links but normal mode reports warnings", async () => {
  const target = await workspace();
  try {
    const manifest = emptyManifest();
    manifest.artifacts.requirements.push({ id: "REQ-001", title: "Auth", source: ".architect/PROJECT_CONTEXT.md" });
    await writeManifest(target, manifest);
    const normal = spawnSync(process.execPath, [CLI, "trace", target], { encoding: "utf8" });
    assert.equal(normal.status, 0, normal.stdout + normal.stderr);
    assert.match(normal.stdout, /TRACE_UNLINKED_REQUIREMENT/);
    const strict = spawnSync(process.execPath, [CLI, "trace", target, "--strict"], { encoding: "utf8" });
    assert.equal(strict.status, 1, strict.stdout + strict.stderr);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("trace command fails for invalid manifests and invalid CLI options", async () => {
  const target = await workspace();
  try {
    await writeAt(target, TRACEABILITY_MANIFEST_PATH, "schema_version: 1\nartifacts: {}\nrelationships: []\n");
    const invalid = spawnSync(process.execPath, [CLI, "trace", target, "--format", "json"], { encoding: "utf8" });
    assert.equal(invalid.status, 1);
    assert.equal(JSON.parse(invalid.stdout).manifest_status, "invalid");

    const usage = spawnSync(process.execPath, [CLI, "trace", target, "--unknown"], { encoding: "utf8" });
    assert.equal(usage.status, 1);
    assert.match(usage.stderr, /Unknown trace option/);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});
