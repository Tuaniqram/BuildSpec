import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stringify } from "yaml";
import { collectAnchorTargets } from "../cli/lib/anchor-validation.js";
import { TRACEABILITY_MANIFEST_PATH } from "../cli/lib/traceability-loader.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "cli", "buildspec.js");

const DOCUMENT = [
  "---",
  "title: Front matter is not a heading",
  "---",
  "# User Authentication",
  "## API: `login` & [logout](x.md) ##",
  "## Notes",
  "## Notes",
  "## Retention {#data-retention}",
  "Setext Heading",
  "--------------",
  '<a id="explicit-anchor"></a>',
  "```",
  "# Fenced Example",
  "```",
  "- list item",
  "---"
].join("\r\n");

async function traceWorkspace(t, requirement) {
  const target = await mkdtemp(path.join(os.tmpdir(), "buildspec-anchor-"));
  t.after(() => rm(target, { recursive: true, force: true }));
  execFileSync(process.execPath, [CLI, "init", target]);
  await writeFile(path.join(target, "PRD.md"), DOCUMENT, "utf8");
  await writeFile(path.join(target, "service.js"), "export {};\n", "utf8");
  const manifest = {
    schema_version: 1,
    artifacts: {
      requirements: [{ id: "REQ-001", title: "Auth", source: "PRD.md", ...requirement }],
      components: [{ id: "COMP-001", title: "Service", source: "service.js", anchor: "line 1" }],
      decisions: [],
      tasks: [],
      tests: []
    },
    relationships: [{ from: "REQ-001", to: "COMP-001", type: "satisfied_by" }]
  };
  await mkdir(path.dirname(path.join(target, TRACEABILITY_MANIFEST_PATH)), { recursive: true });
  await writeFile(path.join(target, TRACEABILITY_MANIFEST_PATH), stringify(manifest), "utf8");
  return (...options) => spawnSync(process.execPath, [CLI, "trace", target, ...options], { encoding: "utf8" });
}

test("anchor targets cover heading text, slugs, custom IDs and HTML anchors", () => {
  const targets = collectAnchorTargets(DOCUMENT);
  for (const expected of [
    "user authentication", "user-authentication", "api: login & logout", "api-login--logout",
    "notes", "notes-1", "data-retention", "retention", "setext heading", "explicit-anchor"
  ]) {
    assert.ok(targets.has(expected), `missing ${expected}`);
  }
  for (const unexpected of ["fenced example", "list item", "title: front matter is not a heading"]) {
    assert.equal(targets.has(unexpected), false, `unexpected ${unexpected}`);
  }
});

test("trace accepts existing anchors and does not check non-Markdown sources", async (t) => {
  const trace = await traceWorkspace(t, { anchor: "#user-authentication" });
  const result = trace("--strict", "--format", "json");
  assert.equal(result.status, 0, result.stdout);
  const report = JSON.parse(result.stdout);
  assert.equal(report.anchors_unresolved, 0);
  assert.deepEqual(report.diagnostics.filter((item) => item.code === "TRACE_UNKNOWN_ANCHOR"), []);
});

test("a missing anchor warns in normal mode and fails strict mode", async (t) => {
  const trace = await traceWorkspace(t, { anchor: "no-such-heading" });
  const normal = trace("--format", "json");
  assert.equal(normal.status, 0, normal.stdout);
  const report = JSON.parse(normal.stdout);
  assert.equal(report.has_errors, false);
  assert.equal(report.anchors_unresolved, 1);
  assert.deepEqual(
    report.diagnostics.filter((item) => item.code === "TRACE_UNKNOWN_ANCHOR").map((item) => [item.severity, item.target]),
    [["WARNING", "REQ-001"]]
  );
  assert.equal(trace("--strict").status, 1);
});
