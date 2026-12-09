import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "cli", "buildspec.js");
const CONFIG = path.join(".architect", "project.yaml");
const SCHEMA = path.join(".architect", "schemas", "project.schema.json");
const CONTEXT = path.join(".architect", "PROJECT_CONTEXT.md");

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

const LEGACY_CONFIG = `buildspec_version: "0.3.0"
project:
  name: "legacy-project"
  stage: "requirements"
stakeholders: []
governance:
  require_architecture_approval: true
  require_destructive_migration_approval: true
  require_security_boundary_approval: true
`;

async function makeWorkspace() {
  const target = await mkdtemp(path.join(os.tmpdir(), "buildspec-doctor-test-"));
  execFileSync(process.execPath, [CLI, "init", target]);
  return target;
}

async function withWorkspace(fn) {
  const target = await makeWorkspace();
  try {
    await fn(target);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
}

function doctor(target) {
  return spawnSync(process.execPath, [CLI, "doctor", target], { encoding: "utf8" });
}

async function snapshotTree(directory) {
  const files = [];

  async function walk(absolute, relative) {
    const entries = await readdir(absolute, { withFileTypes: true });
    entries.sort((left, right) => left.name.localeCompare(right.name));
    for (const entry of entries) {
      const childAbsolute = path.join(absolute, entry.name);
      const childRelative = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await walk(childAbsolute, childRelative);
      } else if (entry.isFile()) {
        files.push({ path: childRelative, content: await readFile(childAbsolute, "utf8") });
      }
    }
  }

  await walk(directory, "");
  return files;
}

test("healthy workspace reports a clean bill of health", async () => {
  await withWorkspace(async (target) => {
    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /BuildSpec workspace looks healthy/i);
    assert.match(result.stdout, /Configuration is valid/);
    assert.match(result.stdout, /Errors: 0/);
    assert.doesNotMatch(result.stdout, /Essential directory is missing/);
  });
});

test("missing required file produces an actionable ERROR", async () => {
  await withWorkspace(async (target) => {
    await rm(path.join(target, ".architect", "framework", "core", "orchestrator.md"));
    const result = doctor(target);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /ERROR/);
    assert.match(result.stdout, /Required workspace file is missing/);
    assert.match(result.stdout, /orchestrator\.md/);
    assert.match(result.stdout, /Fix:/);
    assert.match(result.stdout, /workspace is incomplete/i);
  });
});

test("empty critical file is reported", async () => {
  await withWorkspace(async (target) => {
    await writeFile(path.join(target, CONTEXT), "   \n");
    const result = doctor(target);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /ERROR/);
    assert.match(result.stdout, /Required file is empty/);
    assert.match(result.stdout, /PROJECT_CONTEXT\.md/);
  });
});

test("invalid YAML keeps line/column information and an ERROR severity", async () => {
  await withWorkspace(async (target) => {
    await writeFile(
      path.join(target, CONFIG),
      'schema_version: 1\nbuildspec_version: "0.3.0"\nproject:\n  name: "unterminated\n'
    );
    const result = doctor(target);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /ERROR/);
    assert.match(result.stdout, /\.architect\/project\.yaml:\d+:\d+:/);
    assert.match(result.stdout, /Fix:/);
  });
});

test("invalid configuration values report the property path", async () => {
  await withWorkspace(async (target) => {
    await writeFile(path.join(target, CONFIG), VALID_CONFIG.replace('stage: "discovery"', 'stage: "banana"'));
    const result = doctor(target);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /ERROR/);
    assert.match(result.stdout, /project\.stage: must be one of/);
  });
});

test("multiple simultaneous errors are collected in one run", async () => {
  await withWorkspace(async (target) => {
    await rm(path.join(target, ".architect", "framework", "core", "orchestrator.md"));
    await writeFile(path.join(target, CONTEXT), "");
    await writeFile(path.join(target, SCHEMA), "{ not json");
    await writeFile(path.join(target, CONFIG), VALID_CONFIG.replace('stage: "discovery"', 'stage: "banana"'));

    const result = doctor(target);
    assert.equal(result.status, 1);
    const errorCount = (result.stdout.match(/^  ERROR {2}/gm) || []).length;
    assert.ok(errorCount >= 4, `expected at least 4 errors, got ${errorCount}`);
    assert.match(result.stdout, /Required workspace file is missing/);
    assert.match(result.stdout, /Required file is empty/);
    assert.match(result.stdout, /Workspace project schema file is not valid JSON/);
    assert.match(result.stdout, /project\.stage: must be one of/);
  });
});

test("broken artifact references are warnings and do not fail the run", async () => {
  await withWorkspace(async (target) => {
    const agentsPath = path.join(target, "AGENTS.md");
    const original = await readFile(agentsPath, "utf8");
    await writeFile(agentsPath, `${original}\n[Missing artifact](.architect/example-missing.md)\n`);

    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /WARNING/);
    assert.match(result.stdout, /Referenced file is missing/);
    assert.match(result.stdout, /Errors: 0/);
  });
});

test("reference scanning ignores fenced examples, URLs and anchors", async () => {
  await withWorkspace(async (target) => {
    const agentsPath = path.join(target, "AGENTS.md");
    const original = await readFile(agentsPath, "utf8");
    await writeFile(
      agentsPath,
      `${original}
\`\`\`md
[Example](.architect/example-missing.md)
\`\`\`
[External](https://example.com/guide.md)
[Anchor](#summary)
`
    );

    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.doesNotMatch(result.stdout, /Referenced file is missing/);
    assert.match(result.stdout, /Errors: 0/);
  });
});

test("missing essential directory is an ERROR without duplicate file errors", async () => {
  await withWorkspace(async (target) => {
    await rm(path.join(target, ".architect", "integrations"), { recursive: true, force: true });
    const result = doctor(target);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /ERROR/);
    assert.match(result.stdout, /Essential directory is missing/);
    assert.match(result.stdout, /\.architect\/integrations/);
    assert.doesNotMatch(result.stdout, /Required workspace file is missing/);
  });
});

test("workspace schema integrity is distinct from configuration validation", async () => {
  await withWorkspace(async (target) => {
    await writeFile(path.join(target, SCHEMA), "{ not json");
    const result = doctor(target);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /Workspace project schema file is not valid JSON/);
    assert.match(result.stdout, /Configuration is valid/);
  });
});

test("legacy v0.3.0 configuration is valid and reported as INFO only", async () => {
  await withWorkspace(async (target) => {
    await writeFile(path.join(target, CONFIG), LEGACY_CONFIG);
    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /INFO/);
    assert.match(result.stdout, /No `schema_version` declared/);
    assert.match(result.stdout, /Errors: 0/);
    assert.equal(await readFile(path.join(target, CONFIG), "utf8"), LEGACY_CONFIG);
  });
});

test("doctor is read-only even when diagnostics fail", async () => {
  await withWorkspace(async (target) => {
    await writeFile(path.join(target, CONFIG), VALID_CONFIG.replace('stage: "discovery"', 'stage: "banana"'));
    await writeFile(path.join(target, CONTEXT), "");
    const before = await snapshotTree(target);

    const result = doctor(target);
    assert.equal(result.status, 1);

    const after = await snapshotTree(target);
    assert.deepEqual(after, before);
  });
});
