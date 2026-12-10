import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stringify } from "yaml";
import { declaredRequirementIds } from "../cli/lib/trace-checks.js";
import { TRACEABILITY_MANIFEST_PATH } from "../cli/lib/traceability-loader.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "cli", "buildspec.js");
const PRD = ".architect/requirements/PRD.md";
const ADR = ".architect/decisions/ADR-001.md";

async function writeAt(target, relative, content) {
  const absolute = path.join(target, relative);
  await mkdir(path.dirname(absolute), { recursive: true });
  await writeFile(absolute, content, "utf8");
}

async function workspace(t) {
  const target = await mkdtemp(path.join(os.tmpdir(), "buildspec-checks-"));
  t.after(() => rm(target, { recursive: true, force: true }));
  execFileSync(process.execPath, [CLI, "init", target]);
  const run = (...args) => spawnSync(process.execPath, [CLI, ...args], { cwd: target, encoding: "utf8" });
  return { target, run };
}

/** A workspace whose strict trace passes with no diagnostics. */
async function completeWorkspace(t) {
  const { target, run } = await workspace(t);
  await writeAt(target, PRD, "# PRD\n\n### REQ-001 Shorten\n");
  await writeAt(target, ADR, "# ADR-001\n\n- Status: accepted\n- Approver: owner\n- Superseded by:\n");
  await writeAt(target, "service.js", "export {};\n");
  await writeAt(target, "plan.md", "# Plan\n");
  await writeAt(target, "service.test.js", "// test\n");
  await writeAt(target, TRACEABILITY_MANIFEST_PATH, stringify({
    schema_version: 1,
    artifacts: {
      requirements: [{ id: "REQ-001", title: "Shorten", source: PRD }],
      components: [{ id: "COMP-001", title: "Service", source: "service.js" }],
      decisions: [{ id: "ADR-001", title: "Store", source: ADR }],
      tasks: [{ id: "TASK-001", title: "Build", source: "plan.md" }],
      tests: [{ id: "TEST-001", title: "Tests", source: "service.test.js" }]
    },
    relationships: [
      { from: "REQ-001", to: "COMP-001", type: "satisfied_by" },
      { from: "COMP-001", to: "ADR-001", type: "governed_by" },
      { from: "COMP-001", to: "TASK-001", type: "implemented_by" },
      { from: "TASK-001", to: "TEST-001", type: "verified_by" }
    ]
  }));
  const trace = () => {
    const result = run("trace", "--strict", "--format", "json");
    const report = JSON.parse(result.stdout);
    return { status: result.status, report, codes: report.diagnostics.map((item) => `${item.code} ${item.target}`) };
  };
  return { target, run, trace };
}

test("a complete workspace passes strict trace with no diagnostics", async (t) => {
  const { trace } = await completeWorkspace(t);
  const { status, codes, report } = trace();
  assert.deepEqual(codes, []);
  assert.equal(report.requirements_undeclared, 0);
  assert.equal(status, 0);
});

test("strict trace fails without a manifest and normal trace still passes", async (t) => {
  const { run } = await workspace(t);
  const strict = run("trace", "--strict", "--format", "json");
  assert.equal(strict.status, 1);
  assert.equal(JSON.parse(strict.stdout).manifest_status, "missing");
  assert.match(strict.stderr, /--strict requires a traceability manifest/);
  assert.equal(run("trace").status, 0);
});

test("read commands fail on a directory that does not exist", async (t) => {
  const { run } = await workspace(t);
  for (const args of [["status", "nope"], ["trace", "nope"], ["map", "nope"], ["impact", "REQ-001", "nope"], ["handoff", "nope"]]) {
    const result = run(...args);
    assert.equal(result.status, 1, args.join(" "));
    assert.match(result.stderr, /Directory not found/, args.join(" "));
    assert.equal(result.stdout, "", args.join(" "));
  }
});

test("a subfolder names the nearest workspace and keeps JSON parseable", async (t) => {
  const { target, run } = await workspace(t);
  await mkdir(path.join(target, "src"));
  const result = run("trace", "src", "--format", "json");
  assert.equal(result.status, 0);
  assert.match(result.stderr, /No BuildSpec workspace .* The nearest one is in /);
  assert.equal(JSON.parse(result.stdout).manifest_status, "missing");
  assert.equal(run("trace", "src", "--strict").status, 1);
});

test("a requirement missing from the manifest fails strict trace", async (t) => {
  const { target, trace } = await completeWorkspace(t);
  await writeAt(target, PRD, "# PRD\n\n### REQ-001 Shorten\n\n### REQ-002 Expire\n");
  const { status, codes, report } = trace();
  assert.deepEqual(codes, ["TRACE_UNDECLARED_REQUIREMENT REQ-002"]);
  assert.equal(report.requirements_undeclared, 1);
  assert.equal(report.has_errors, false);
  assert.equal(status, 1);
});

test("only declaring positions count as requirement declarations", () => {
  const ids = declaredRequirementIds([
    "## REQ-001 Heading",
    "- REQ-002 list",
    "1. **REQ-003** ordered",
    "- [ ] REQ-004 checkbox",
    "| REQ-005 | table |",
    "**REQ-006**: bold",
    "See REQ-100 in prose.",
    "REQ-101 starting a sentence.",
    "<!-- - REQ-102 commented out -->",
    "```",
    "- REQ-103 fenced",
    "```"
  ].join("\r\n"));
  assert.deepEqual([...ids], ["REQ-001", "REQ-002", "REQ-003", "REQ-004", "REQ-005", "REQ-006"]);
});

test("empty sources warn without failing strict trace", async (t) => {
  const { target, trace } = await completeWorkspace(t);
  await writeAt(target, "service.test.js", "\n");
  const { status, codes } = trace();
  assert.deepEqual(codes, ["TRACE_EMPTY_SOURCE TEST-001"]);
  assert.equal(status, 0);
});

test("inactive governing decisions warn without failing strict trace", async (t) => {
  const { target, trace } = await completeWorkspace(t);
  const original = await readFile(path.join(target, ADR), "utf8");
  for (const [from, to] of [
    ["Status: accepted", "Status: rejected"],
    ["Status: accepted", "Status: Superseded by ADR-002"],
    ["Status: accepted", "Status: deprecated"],
    ["- Superseded by:", "- Superseded by: ADR-002"]
  ]) {
    await writeAt(target, ADR, original.replace(from, to));
    const { status, codes } = trace();
    assert.deepEqual(codes, ["TRACE_INACTIVE_DECISION COMP-001 -> ADR-001"], to);
    assert.equal(status, 0, to);
  }
});

test("the PRD template numbers requirements the way the manifest does", async () => {
  const template = await readFile(path.join(ROOT, "templates", "requirements", "PRD.md"), "utf8");
  assert.match(template, /REQ-001/);
  assert.doesNotMatch(template, /FR-001/);
  assert.deepEqual([...declaredRequirementIds(template)], []);
});
