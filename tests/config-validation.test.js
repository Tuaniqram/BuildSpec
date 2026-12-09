import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseProjectYaml, validateConfig } from "../cli/lib/config-validation.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "cli", "buildspec.js");
const CONFIG = path.join(".architect", "project.yaml");

const VALID_CONFIG = `schema_version: 1
buildspec_version: "0.3.0"
project:
  name: "demo"
  stage: "discovery"
governance:
  require_architecture_approval: true
  require_destructive_migration_approval: true
  require_security_boundary_approval: true
`;

async function initWorkspace() {
  const target = await mkdtemp(path.join(os.tmpdir(), "buildspec-config-test-"));
  execFileSync(process.execPath, [CLI, "init", target]);
  return target;
}

async function writeConfig(target, content) {
  await writeFile(path.join(target, CONFIG), content);
}

function doctor(target) {
  return spawnSync(process.execPath, [CLI, "doctor", target], { encoding: "utf8" });
}

async function withWorkspace(fn) {
  const target = await initWorkspace();
  try {
    await fn(target);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
}

test("doctor accepts a valid configuration", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(target, VALID_CONFIG);
    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /configuration is valid/i);
  });
});

test("invalid YAML is reported with file and line/column", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(
      target,
      'schema_version: 1\nbuildspec_version: "0.3.0"\nproject:\n  name: "unterminated\n'
    );
    const result = doctor(target);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /Configuration \(\.architect\/project\.yaml\)/);
    assert.match(result.stdout, /\.architect\/project\.yaml:\d+:\d+:/);
  });
});

test("missing required properties are reported with their path", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(
      target,
      'schema_version: 1\nbuildspec_version: "0.3.0"\nproject:\n  name: "demo"\n  stage: "discovery"\n'
    );
    const result = doctor(target);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /governance: required property is missing/);
    assert.match(result.stdout, /configuration is invalid/i);
  });
});

test("invalid enum values are rejected", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(
      target,
      `schema_version: 1
buildspec_version: "0.3.0"
project:
  name: "demo"
  stage: "banana"
governance:
  require_architecture_approval: true
  require_destructive_migration_approval: true
  require_security_boundary_approval: true
`
    );
    const result = doctor(target);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /project\.stage: must be one of/);
  });
});

test("incorrect data types are rejected", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(
      target,
      `schema_version: 1
buildspec_version: "0.3.0"
project:
  name: "demo"
  stage: "discovery"
governance:
  require_architecture_approval: "yes"
  require_destructive_migration_approval: true
  require_security_boundary_approval: true
`
    );
    const result = doctor(target);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /governance\.require_architecture_approval: must be boolean/);
  });
});

test("unsupported schema versions are rejected explicitly", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(target, VALID_CONFIG.replace("schema_version: 1", "schema_version: 2"));
    const result = doctor(target);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /unsupported configuration schema version 2/);
  });
});

test("existing v0.3.0 workspaces without schema_version remain valid", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(
      target,
      `buildspec_version: "0.3.0"
project:
  name: "legacy-project"
  stage: "requirements"
stakeholders: []
governance:
  require_architecture_approval: true
  require_destructive_migration_approval: true
  require_security_boundary_approval: true
`
    );
    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /configuration is valid/i);
  });
});

test("an empty configuration file is rejected, not defaulted", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(target, "");
    const result = doctor(target);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /configuration is empty/i);
  });
});

test("a missing configuration file fails the doctor check", async () => {
  await withWorkspace(async (target) => {
    await rm(path.join(target, CONFIG));
    const result = doctor(target);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /✗ \.architect\/project\.yaml/);
    assert.match(result.stdout, /workspace is incomplete/i);
  });
});

test("validation never modifies the user's configuration file", async () => {
  await withWorkspace(async (target) => {
    const invalid = 'schema_version: 1\nbuildspec_version: "0.3.0"\nproject:\n  name: "demo"\n  stage: "nope"\n';
    await writeConfig(target, invalid);
    const result = doctor(target);
    assert.equal(result.status, 1);
    assert.equal(await readFile(path.join(target, CONFIG), "utf8"), invalid);
  });
});

test("parseProjectYaml reports YAML syntax errors with position", () => {
  const parsed = parseProjectYaml("project: [unclosed\n", "custom.yaml");
  assert.ok(parsed.errors.length > 0);
  assert.match(parsed.errors[0], /^custom\.yaml:\d+:\d+:/);
});

test("validateConfig reports array-index and nested property paths", async () => {
  const result = await validateConfig({
    schema_version: 1,
    buildspec_version: "0.3.0",
    project: { name: "demo", stage: "discovery" },
    stakeholders: [123],
    governance: {
      require_architecture_approval: true,
      require_destructive_migration_approval: true,
      require_security_boundary_approval: true
    }
  });
  assert.equal(result.valid, false);
  assert.match(result.errors.join("\n"), /stakeholders\.0: must be string/);
});
