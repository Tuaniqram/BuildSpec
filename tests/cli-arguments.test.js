import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "cli", "buildspec.js");

async function sandbox(t) {
  const cwd = await mkdtemp(path.join(os.tmpdir(), "buildspec-args-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const run = (...args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8" });
  return { cwd, run };
}

test("init, doctor and update print help without touching the filesystem", async (t) => {
  const { cwd, run } = await sandbox(t);
  for (const command of ["init", "doctor", "update"]) {
    for (const flag of ["--help", "-h"]) {
      const result = run(command, flag);
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /Usage:/);
    }
  }
  assert.deepEqual(await readdir(cwd), []);
});

test("init, doctor and update reject unknown options and extra arguments", async (t) => {
  const { cwd, run } = await sandbox(t);
  for (const args of [
    ["init", "--force"],
    ["init", "first", "second"],
    ["init", "--format", "json"],
    ["update", "--force"],
    ["update", "first", "second"],
    ["doctor", "--strict"],
    ["doctor", "first", "second"],
    ["doctor", "--format"],
    ["doctor", "--format", "xml"],
    ["doctor", "--format="]
  ]) {
    const result = run(...args);
    assert.equal(result.status, 1, args.join(" "));
    assert.match(result.stderr, /Usage: npx buildspec/, args.join(" "));
    assert.equal(result.stdout, "", args.join(" "));
  }
  assert.deepEqual(await readdir(cwd), []);
});

test("doctor --format json reports a healthy workspace without file contents", async (t) => {
  const { run } = await sandbox(t);
  assert.equal(run("init", "app").status, 0);
  const result = run("doctor", "--format", "json", "app");
  assert.equal(result.status, 0, result.stdout);
  const report = JSON.parse(result.stdout);
  assert.equal(report.schema_version, 1);
  assert.equal(report.report_type, "doctor");
  assert.equal(report.configuration, "valid");
  assert.equal(report.has_errors, false);
  assert.equal(report.summary.errors, 0);
  assert.equal(report.required_files.length, 8);
  assert.ok(report.required_files.every((file) => Object.keys(file).join() === "path,state"));
});

test("doctor --format=json stays parseable and exits 1 for a missing workspace", async (t) => {
  const { run } = await sandbox(t);
  const result = run("doctor", "--format=json");
  assert.equal(result.status, 1);
  const report = JSON.parse(result.stdout);
  assert.equal(report.has_errors, true);
  assert.equal(report.configuration, "not_checked");
  assert.equal(report.summary.errors, report.diagnostics.filter((item) => item.severity === "ERROR").length);
});
