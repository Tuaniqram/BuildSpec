import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseDecisionMetadata } from "../cli/lib/adr-metadata.js";
import { INSTALL_RECORD_PATH } from "../cli/lib/workspace-install.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "cli", "buildspec.js");
const WORKFLOW = ".architect/framework/workflows/01-initialize.md";
const SHIPPED = (await readFile(path.join(ROOT, "framework", "workflows", "01-initialize.md"), "utf8")).replace(/\r\n/g, "\n");
const OLD = "# An older shipped workflow\nLine two\n";
const sha = (text) => createHash("sha256").update(text).digest("hex");

async function workspace(t, { init = true } = {}) {
  const target = await mkdtemp(path.join(os.tmpdir(), "buildspec-upgrade-"));
  t.after(() => rm(target, { recursive: true, force: true }));
  const run = (...args) => spawnSync(process.execPath, [CLI, ...args], { cwd: target, encoding: "utf8" });
  if (init) assert.equal(run("init").status, 0);
  const read = (relative) => readFile(path.join(target, relative), "utf8");
  const write = async (relative, content) => {
    await mkdir(path.dirname(path.join(target, relative)), { recursive: true });
    await writeFile(path.join(target, relative), content, "utf8");
  };
  const record = async () => JSON.parse(await read(INSTALL_RECORD_PATH));
  /** Pretend an earlier release installed `content` at `relative`. */
  const installedEarlier = async (relative, content) => {
    const data = await record();
    data.files[relative] = sha(content.replace(/\r\n/g, "\n"));
    await write(INSTALL_RECORD_PATH, JSON.stringify(data));
    await write(relative, content);
  };
  return { target, run, read, write, record, installedEarlier };
}

test("init records only BuildSpec-owned files", async (t) => {
  const { record } = await workspace(t);
  const files = Object.keys((await record()).files);
  assert.ok(files.includes(WORKFLOW));
  assert.ok(files.every((file) => /^\.architect\/(framework|templates|schemas|integrations)\//.test(file)));
});

test("update refreshes an unedited file and keeps its line endings", async (t) => {
  const { run, read, installedEarlier } = await workspace(t);
  for (const eol of ["\n", "\r\n"]) {
    await installedEarlier(WORKFLOW, OLD.replace(/\n/g, eol));
    const result = run("update");
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Updated unedited file: \.architect\/framework\/workflows\/01-initialize\.md/);
    assert.equal(await read(WORKFLOW), SHIPPED.replace(/\n/g, eol));
  }
});

test("update preserves edited files and project files", async (t) => {
  const { run, read, write, installedEarlier } = await workspace(t);
  await installedEarlier(WORKFLOW, OLD);
  await write(WORKFLOW, `${OLD}my note\n`);
  await write("AGENTS.md", "# mine, see .architect/\n");
  await write(".architect/project.yaml", "mine: true\n");
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const result = run("update");
    assert.match(result.stdout, /Preserved modified file: \.architect\/framework\/workflows\/01-initialize\.md/);
    assert.match(result.stdout, /updated 0 unedited files/);
  }
  assert.equal(await read(WORKFLOW), `${OLD}my note\n`);
  assert.equal(await read("AGENTS.md"), "# mine, see .architect/\n");
  assert.equal(await read(".architect/project.yaml"), "mine: true\n");
});

test("without a record, update replaces nothing and records files that already match", async (t) => {
  const { target, run, read, write, record } = await workspace(t);
  await rm(path.join(target, INSTALL_RECORD_PATH));
  const other = ".architect/framework/workflows/02-requirements.md";
  await write(other, OLD);
  await write(WORKFLOW, SHIPPED.replace(/\n/g, "\r\n"));
  const result = run("update");
  assert.doesNotMatch(result.stdout, /01-initialize/);
  assert.match(result.stdout, /Preserved file that differs from this release \(no install record\): .*02-requirements/);
  assert.equal(await read(other), OLD);
  const files = (await record()).files;
  assert.equal(files[WORKFLOW], sha(SHIPPED));
  assert.equal(files[other], undefined);
});

test("a corrupt record makes update replace nothing", async (t) => {
  const { run, read, write } = await workspace(t);
  await write(WORKFLOW, OLD);
  await write(INSTALL_RECORD_PATH, "{not json");
  const result = run("update");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Could not read/);
  assert.equal(await read(WORKFLOW), OLD);
});

test("update does not write through a symlinked framework file", async (t) => {
  const { target, run, installedEarlier } = await workspace(t);
  const outside = await mkdtemp(path.join(os.tmpdir(), "buildspec-outside-"));
  t.after(() => rm(outside, { recursive: true, force: true }));
  await installedEarlier(WORKFLOW, OLD);
  const external = path.join(outside, "external.md");
  await writeFile(external, OLD, "utf8");
  await rm(path.join(target, WORKFLOW));
  try {
    await symlink(external, path.join(target, WORKFLOW), "file");
  } catch (error) {
    if (error.code === "EPERM") return t.skip("symbolic links are not permitted here");
    throw error;
  }
  assert.equal(run("update").status, 0);
  assert.equal(await readFile(external, "utf8"), OLD);
});

test("doctor warns when AGENTS.md never points to the workspace", async (t) => {
  const { run, write } = await workspace(t, { init: false });
  await write("AGENTS.md", "# My rules\n");
  assert.equal(run("init").status, 0);
  const report = JSON.parse(run("doctor", "--format", "json").stdout);
  assert.equal(report.has_errors, false);
  assert.deepEqual(report.diagnostics.filter((item) => item.target === "AGENTS.md").map((item) => item.severity), ["WARNING"]);
  await write("AGENTS.md", "# My rules\nRead .architect/project.yaml first.\n");
  const fixed = JSON.parse(run("doctor", "--format", "json").stdout);
  assert.deepEqual(fixed.diagnostics.filter((item) => item.target === "AGENTS.md"), []);
});

test("decision metadata accepts bold fields and ignores fenced examples", () => {
  const metadata = parseDecisionMetadata([
    "```",
    "- Status: accepted",
    "```",
    "**Status:** Proposed",
    "- **Approver**: Dana",
    "__Owner:__ Lee",
    "**Supersedes:**",
    "- Date: 2026-12-10"
  ].join("\r\n"));
  assert.deepEqual(metadata, { status: "Proposed", approver: "Dana", owner: "Lee", supersedes: "", date: "2026-12-10" });
});

test("every command accepts --help without doing anything", async (t) => {
  const { run } = await workspace(t, { init: false });
  for (const command of ["init", "doctor", "update", "status", "trace", "map", "impact", "handoff"]) {
    for (const flag of ["--help", "-h"]) {
      const result = run(command, flag);
      assert.equal(result.status, 0, `${command} ${flag}: ${result.stderr}`);
      assert.match(result.stdout, /Usage:/);
    }
  }
});

test("handoff --force regenerates only a generated handoff", async (t) => {
  const { run, read, write } = await workspace(t);
  const output = ".architect/implementation/HANDOFF.md";
  assert.equal(run("handoff").status, 0);
  const generated = await read(output);
  await write(output, `${generated}stale\n`);
  const refused = run("handoff");
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /--force/);
  assert.equal(run("handoff", "--force").status, 0);
  assert.equal(await read(output), generated);

  await write("notes.md", "# My notes\n");
  const unrelated = run("handoff", "--output", "notes.md", "--force");
  assert.equal(unrelated.status, 1);
  assert.match(unrelated.stderr, /not a handoff generated by BuildSpec/);
  assert.equal(await read("notes.md"), "# My notes\n");
});

test("the package requires a supported Node release", async () => {
  const manifest = JSON.parse(await readFile(path.join(ROOT, "package.json"), "utf8"));
  assert.equal(manifest.engines.node, ">=22");
});
