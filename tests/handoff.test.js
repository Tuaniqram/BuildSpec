import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stringify } from "yaml";
import { generateImplementationHandoff, DEFAULT_HANDOFF_PATH } from "../cli/lib/handoff-generator.js";
import { TRACEABILITY_MANIFEST_PATH } from "../cli/lib/traceability-loader.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "cli", "buildspec.js");
const emptyManifest = () => ({ schema_version: 1, artifacts: { requirements: [], components: [], decisions: [], tasks: [], tests: [] }, relationships: [] });

async function workspace() {
  const target = await mkdtemp(path.join(os.tmpdir(), "buildspec-handoff-"));
  execFileSync(process.execPath, [CLI, "init", target]);
  return target;
}

async function writeAt(target, relative, content = "# Source\n") {
  const absolute = path.join(target, relative);
  await mkdir(path.dirname(absolute), { recursive: true });
  await writeFile(absolute, content, "utf8");
}

async function fixture(target) {
  const manifest = emptyManifest();
  const artifacts = [
    ["requirements", "REQ-001", "Login requirement", ".architect/requirements/PRD.md"],
    ["components", "COMP-001", "Authentication component", ".architect/architecture/ARCHITECTURE.md"],
    ["decisions", "ADR-001", "Session strategy", ".architect/decisions/ADR-001.md"],
    ["decisions", "ADR-002", "Token strategy", ".architect/decisions/ADR-002.md"],
    ["tasks", "TASK-001", "Implement login", ".architect/implementation/IMPLEMENTATION_PLAN.md"],
    ["tests", "TEST-001", "Login integration test", "tests/login.test.js"]
  ];
  for (const [category, id, title, source] of artifacts) {
    manifest.artifacts[category].push({ id, title, source });
    const sourceText = id === "ADR-001" ? "# Session ADR\n\n- Status: accepted\n- Approver: Project Owner\n" : id === "ADR-002" ? "# Token ADR\n\n- Status: proposed\n" : "# " + title + "\n";
    await writeAt(target, source, sourceText);
  }
  manifest.relationships.push(
    { from: "REQ-001", to: "COMP-001", type: "satisfied_by" },
    { from: "COMP-001", to: "ADR-001", type: "governed_by" },
    { from: "COMP-001", to: "TASK-001", type: "implemented_by" },
    { from: "TASK-001", to: "TEST-001", type: "verified_by" }
  );
  await writeAt(target, TRACEABILITY_MANIFEST_PATH, stringify(manifest));
}

test("handoff includes explicit artifacts, coverage and approved-decision distinction", async () => {
  const target = await workspace();
  try {
    await fixture(target);
    const result = await generateImplementationHandoff(target);
    assert.equal(result.status, "valid");
    assert.equal(result.decisionsApproved, 1);
    assert.equal(result.decisionsNeedsReview, 1);
    assert.match(result.content, /REQ-001 — Login requirement/);
    assert.match(result.content, /Approved Decisions/);
    assert.match(result.content, /ADR-001 — Session strategy/);
    assert.match(result.content, /Decisions Requiring Review/);
    assert.match(result.content, /ADR-002 — Token strategy/);
    assert.match(result.content, /Requirement coverage: 100.0%/);
    assert.match(result.content, /Do not invent requirements/);
  } finally { await rm(target, { recursive: true, force: true }); }
});

test("handoff without a manifest does not invent project artifacts", async () => {
  const target = await workspace();
  try {
    const result = await generateImplementationHandoff(target);
    assert.equal(result.status, "valid");
    assert.equal(result.manifestConfigured, false);
    assert.match(result.content, /No traceability manifest is configured/);
    assert.doesNotMatch(result.content, /REQ-001/);
  } finally { await rm(target, { recursive: true, force: true }); }
});

test("handoff rejects invalid project configuration and invalid manifest", async () => {
  const target = await workspace();
  try {
    await writeAt(target, ".architect/project.yaml", "project: [invalid");
    const badConfig = await generateImplementationHandoff(target);
    assert.equal(badConfig.status, "invalid");
    await writeAt(target, ".architect/project.yaml", "schema_version: 1\nbuildspec_version: \"0.4.0\"\nproject:\n  name: Demo\n  purpose: \"\"\n  stage: discovery\n  status: draft\nstakeholders: []\nconstraints:\n  budget: unknown\n  timeline: unknown\n  hosting: undecided\n  technology: []\n  privacy: []\ndecisions:\n  architecture_style: undecided\ngovernance:\n  require_architecture_approval: true\n  require_destructive_migration_approval: true\n  require_security_boundary_approval: true\n");
    await writeAt(target, TRACEABILITY_MANIFEST_PATH, "schema_version: 1\nartifacts: {}\nrelationships: []\n");
    const badManifest = await generateImplementationHandoff(target);
    assert.equal(badManifest.status, "invalid");
  } finally { await rm(target, { recursive: true, force: true }); }
});

test("handoff CLI creates output and refuses to overwrite an existing file", async () => {
  const target = await workspace();
  try {
    const first = spawnSync(process.execPath, [CLI, "handoff", target], { encoding: "utf8" });
    assert.equal(first.status, 0, first.stdout + first.stderr);
    const output = path.join(target, DEFAULT_HANDOFF_PATH);
    const original = await readFile(output, "utf8");
    const second = spawnSync(process.execPath, [CLI, "handoff", target], { encoding: "utf8" });
    assert.equal(second.status, 1);
    assert.match(second.stderr, /Refusing to overwrite/);
    assert.equal(await readFile(output, "utf8"), original);
  } finally { await rm(target, { recursive: true, force: true }); }
});

test("handoff CLI creates safe custom output paths inside the workspace", async () => {
  const target = await workspace();
  try {
    const result = spawnSync(process.execPath, [CLI, "handoff", target, "--output", ".architect/reports/HANDOFF.md"], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(await readFile(path.join(target, ".architect/reports/HANDOFF.md"), "utf8"), /Implementation Handoff/);
  } finally { await rm(target, { recursive: true, force: true }); }
});

test("handoff CLI rejects output paths outside the workspace", async () => {
  const target = await workspace();
  try {
    const result = spawnSync(process.execPath, [CLI, "handoff", target, "--output", "../outside.md"], { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Unsafe handoff output path/);
  } finally { await rm(target, { recursive: true, force: true }); }
});

test("handoff CLI rejects unknown options", async () => {
  const target = await workspace();
  try {
    const result = spawnSync(process.execPath, [CLI, "handoff", target, "--unknown"], { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Unknown handoff option/);
  } finally { await rm(target, { recursive: true, force: true }); }
});
