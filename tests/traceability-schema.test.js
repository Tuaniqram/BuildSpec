import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { validateTraceabilityManifest } from "../cli/lib/traceability-schema.js";
import {
  loadTraceabilityManifest,
  TRACEABILITY_MANIFEST_PATH,
  validateTraceabilitySourcePath
} from "../cli/lib/traceability-loader.js";

function emptyManifest() {
  return {
    schema_version: 1,
    artifacts: { requirements: [], components: [], decisions: [], tasks: [], tests: [] },
    relationships: []
  };
}

async function workspace() {
  const target = await mkdtemp(path.join(os.tmpdir(), "buildspec-traceability-"));
  await mkdir(path.join(target, ".architect", "traceability"), { recursive: true });
  return target;
}

async function writeManifest(target, source) {
  const file = path.join(target, TRACEABILITY_MANIFEST_PATH);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, source, "utf8");
}

test("traceability schema accepts an empty optional manifest", async () => {
  const result = await validateTraceabilityManifest(emptyManifest());
  assert.deepEqual(result, { valid: true, errors: [] });
});

test("traceability schema enforces category-specific identifiers and closed object shapes", async () => {
  const manifest = emptyManifest();
  manifest.artifacts.requirements.push({ id: "COMP-001", title: "Authentication", source: ".architect/requirements/PRD.md" });
  const result = await validateTraceabilityManifest(manifest);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes("REQ-")));
});

test("traceability schema rejects unsupported versions and relationship types", async () => {
  const manifest = emptyManifest();
  manifest.schema_version = 2;
  manifest.relationships.push({ from: "REQ-001", to: "COMP-001", type: "depends_on" });
  const result = await validateTraceabilityManifest(manifest);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes("schema_version")));
  assert.ok(result.errors.some((error) => error.includes("satisfied_by")));
});

test("source paths must be normalized, relative POSIX paths without traversal", () => {
  for (const value of ["", "/etc/passwd", "../outside.md", ".architect/../outside.md", "C:/outside.md", "folder\\file.md", "folder//file.md", "./file.md"]) {
    assert.ok(validateTraceabilitySourcePath(value), `expected rejection for ${value}`);
  }
  assert.equal(validateTraceabilitySourcePath(".architect/requirements/PRD.md"), null);
});

test("traceability loader reports an absent manifest without failing a workspace", async () => {
  const target = await workspace();
  try {
    const result = await loadTraceabilityManifest(target);
    assert.equal(result.status, "missing");
    assert.deepEqual(result.errors, []);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("traceability loader validates YAML schema and existing source files", async () => {
  const target = await workspace();
  try {
    await mkdir(path.join(target, ".architect", "requirements"), { recursive: true });
    await writeFile(path.join(target, ".architect", "requirements", "PRD.md"), "# Requirements\n");
    const manifest = emptyManifest();
    manifest.artifacts.requirements.push({
      id: "REQ-001",
      title: "Authentication",
      source: ".architect/requirements/PRD.md",
      anchor: "Authentication"
    });
    await writeManifest(target, `schema_version: 1\nartifacts:\n  requirements:\n    - id: REQ-001\n      title: Authentication\n      source: .architect/requirements/PRD.md\n      anchor: Authentication\n  components: []\n  decisions: []\n  tasks: []\n  tests: []\nrelationships: []\n`);
    const result = await loadTraceabilityManifest(target);
    assert.equal(result.status, "valid");
    assert.deepEqual(result.errors, []);
    assert.equal(result.data.artifacts.requirements[0].id, "REQ-001");
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("traceability loader rejects missing source files and malformed YAML", async () => {
  const target = await workspace();
  try {
    await writeManifest(target, `schema_version: 1\nartifacts:\n  requirements:\n    - id: REQ-001\n      title: Missing\n      source: .architect/requirements/MISSING.md\n  components: []\n  decisions: []\n  tasks: []\n  tests: []\nrelationships: []\n`);
    const missing = await loadTraceabilityManifest(target);
    assert.equal(missing.status, "invalid");
    assert.ok(missing.errors.some((error) => error.includes("does not exist")));

    await writeManifest(target, "schema_version: [broken\n");
    const malformed = await loadTraceabilityManifest(target);
    assert.equal(malformed.status, "invalid");
    assert.ok(malformed.errors.length > 0);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("traceability loader rejects source symlinks that escape the workspace", async (t) => {
  const target = await workspace();
  const outside = await mkdtemp(path.join(os.tmpdir(), "buildspec-trace-outside-"));
  try {
    await writeFile(path.join(outside, "external.md"), "outside");
    const link = path.join(target, ".architect", "external.md");
    try {
      await symlink(path.join(outside, "external.md"), link, "file");
    } catch (error) {
      if (["EPERM", "EACCES", "ENOTSUP", "EINVAL"].includes(error.code)) {
        t.skip(`Symbolic links are unavailable on this platform: ${error.code}`);
        return;
      }
      throw error;
    }
    await writeManifest(target, `schema_version: 1\nartifacts:\n  requirements:\n    - id: REQ-001\n      title: External\n      source: .architect/external.md\n  components: []\n  decisions: []\n  tasks: []\n  tests: []\nrelationships: []\n`);
    const result = await loadTraceabilityManifest(target);
    assert.equal(result.status, "invalid");
    assert.ok(result.errors.some((error) => error.includes("outside the workspace")));
  } finally {
    await rm(target, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});
