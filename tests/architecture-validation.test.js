import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "cli", "buildspec.js");
const CONFIG = path.join(".architect", "project.yaml");

function configYaml({
  stage = "discovery",
  style = "undecided",
  name = "demo",
  technology = [],
  privacy = [],
  hosting = "undecided",
  legacy = false
} = {}) {
  const schemaLine = legacy ? "" : "schema_version: 1\n";
  return `${schemaLine}buildspec_version: "0.3.0"
project:
  name: ${JSON.stringify(name)}
  stage: ${JSON.stringify(stage)}
constraints:
  hosting: ${JSON.stringify(hosting)}
  technology: ${JSON.stringify(technology)}
  privacy: ${JSON.stringify(privacy)}
decisions:
  architecture_style: ${JSON.stringify(style)}
governance:
  require_architecture_approval: true
  require_destructive_migration_approval: true
  require_security_boundary_approval: true
`;
}

async function initWorkspace() {
  const target = await mkdtemp(path.join(os.tmpdir(), "buildspec-arch-test-"));
  execFileSync(process.execPath, [CLI, "init", target]);
  return target;
}

async function withWorkspace(fn) {
  const target = await initWorkspace();
  try {
    await fn(target);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
}

function doctor(target) {
  return spawnSync(process.execPath, [CLI, "doctor", target], { encoding: "utf8" });
}

async function writeFileAt(target, relative, content) {
  const absolute = path.join(target, relative);
  await mkdir(path.dirname(absolute), { recursive: true });
  await writeFile(absolute, content);
}

async function writeConfig(target, options) {
  await writeFile(path.join(target, CONFIG), configYaml(options));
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

test("complete architecture workspace passes with no findings", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(target, { stage: "architecture", style: "modular-monolith" });
    await writeFileAt(target, ".architect/requirements/PRD.md", "# PRD\n");
    await writeFileAt(target, ".architect/architecture/ARCHITECTURE.md", "# Architecture\n");
    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Architecture validation/);
    assert.match(result.stdout, /Errors: 0 {2}Warnings: 0/);
  });
});

test("missing stage artifact is a warning, not a failure", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(target, { stage: "architecture", style: "modular-monolith" });
    await writeFileAt(target, ".architect/requirements/PRD.md", "# PRD\n");
    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /System architecture document is missing/);
    assert.match(result.stdout, /Errors: 0/);
  });
});

test("missing conditional database artifact warns when technology implies it", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(target, { technology: ["postgres"] });
    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /database technology is configured/);
    assert.match(result.stdout, /Errors: 0/);
  });
});

test("optional artifacts are not flagged", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(target, { stage: "discovery" });
    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.doesNotMatch(result.stdout, /DATABASE_DESIGN|API_SPECIFICATION|THREAT_MODEL|DEPLOYMENT/);
    assert.match(result.stdout, /Warnings: 0/);
  });
});

test("unresolved architecture style at architecture stage is an ERROR", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(target, { stage: "architecture", style: "undecided" });
    await writeFileAt(target, ".architect/requirements/PRD.md", "# PRD\n");
    await writeFileAt(target, ".architect/architecture/ARCHITECTURE.md", "# Architecture\n");
    const result = doctor(target);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /Consequential architecture decision is unresolved/);
    assert.match(result.stdout, /ERROR {2}\[architecture\]/);
  });
});

test("a proposed decision record is a warning awaiting approval", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(target, { stage: "architecture", style: "modular-monolith" });
    await writeFileAt(target, ".architect/requirements/PRD.md", "# PRD\n");
    await writeFileAt(target, ".architect/architecture/ARCHITECTURE.md", "# Architecture\n");
    await writeFileAt(
      target,
      ".architect/decisions/ADR-001-style.md",
      "# ADR-001: Style\n\n- Status: proposed\n- Approver:\n\n## Decision\nModular monolith.\n\n## Rationale\nSimple.\n"
    );
    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /proposed and awaiting human approval/);
    assert.match(result.stdout, /Errors: 0/);
  });
});

test("an accepted decision without approver or rationale warns", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(target, { stage: "architecture", style: "modular-monolith" });
    await writeFileAt(target, ".architect/requirements/PRD.md", "# PRD\n");
    await writeFileAt(target, ".architect/architecture/ARCHITECTURE.md", "# Architecture\n");
    await writeFileAt(
      target,
      ".architect/decisions/ADR-001-style.md",
      "# ADR-001: Style\n\n- Status: accepted\n- Approver:\n\n## Decision\nModular monolith.\n"
    );
    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /no recorded approver/);
    assert.match(result.stdout, /no rationale/);
  });
});

test("a superseded decision referencing a missing ADR warns", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(target, { stage: "architecture", style: "modular-monolith" });
    await writeFileAt(target, ".architect/requirements/PRD.md", "# PRD\n");
    await writeFileAt(target, ".architect/architecture/ARCHITECTURE.md", "# Architecture\n");
    await writeFileAt(
      target,
      ".architect/decisions/ADR-001-style.md",
      "# ADR-001: Style\n\n- Status: accepted\n- Approver: Alice\n- Superseded by: ADR-002\n\n## Decision\nModular monolith.\n\n## Rationale\nSimple.\n"
    );
    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /references ADR-002, which was not found/);
  });
});

test("broken architecture references are warnings", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(target, { stage: "architecture", style: "modular-monolith" });
    await writeFileAt(target, ".architect/requirements/PRD.md", "# PRD\n");
    await writeFileAt(
      target,
      ".architect/architecture/ARCHITECTURE.md",
      "# Architecture\n\nSee [Design](../api/missing.md).\n"
    );
    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Referenced artifact is missing/);
    assert.match(result.stdout, /\.architect\/api\/missing\.md/);
  });
});

test("architecture document referencing a missing ADR warns", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(target, { stage: "architecture", style: "modular-monolith" });
    await writeFileAt(target, ".architect/requirements/PRD.md", "# PRD\n");
    await writeFileAt(target, ".architect/architecture/ARCHITECTURE.md", "# Architecture\n\nSee ADR-007.\n");
    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Referenced decision ADR-007 was not found/);
  });
});

test("project context and project.yaml mismatches warn", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(target, { stage: "discovery", name: "alpha" });
    await writeFileAt(
      target,
      ".architect/PROJECT_CONTEXT.md",
      "# Project Context\n\n- Name: beta\n- Purpose: x\n- Current stage: architecture\n"
    );
    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Project name differs from configuration/);
    assert.match(result.stdout, /Current stage differs from configuration/);
  });
});

test("multiple architecture issues are collected in one run", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(target, {
      stage: "implementation",
      style: "undecided",
      technology: ["postgres", "rest"],
      hosting: "aws"
    });
    const result = doctor(target);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /Consequential architecture decision is unresolved/);
    assert.match(result.stdout, /No requirements baseline/);
    assert.match(result.stdout, /System architecture document is missing/);
    assert.match(result.stdout, /Implementation plan is missing/);
    assert.match(result.stdout, /database technology is configured/);
    assert.match(result.stdout, /API technology is configured/);
    assert.match(result.stdout, /hosting target is configured/);
    const warnings = (result.stdout.match(/^  WARNING {2}/gm) || []).length;
    assert.ok(warnings >= 6, `expected at least 6 warnings, got ${warnings}`);
  });
});

test("warning-only architecture findings exit 0", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(target, { stage: "requirements", style: "modular-monolith" });
    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /No requirements baseline/);
    assert.match(result.stdout, /Errors: 0/);
  });
});

test("legacy v0.3.0 discovery workspace stays valid", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(target, { stage: "discovery", style: "undecided", legacy: true });
    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Errors: 0/);
    assert.doesNotMatch(result.stdout, /Consequential architecture decision is unresolved/);
  });
});

test("architecture checks are skipped when configuration is invalid", async () => {
  await withWorkspace(async (target) => {
    await writeFile(path.join(target, CONFIG), configYaml({ stage: "banana" }));
    const result = doctor(target);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /Architecture validation/);
    assert.match(result.stdout, /skipped \(valid configuration required\)/);
    assert.doesNotMatch(result.stdout, /Consequential architecture decision is unresolved/);
  });
});

test("architecture validation is read-only", async () => {
  await withWorkspace(async (target) => {
    await writeConfig(target, { stage: "implementation", style: "undecided", technology: ["postgres"], hosting: "aws" });
    await writeFileAt(target, ".architect/architecture/ARCHITECTURE.md", "# Architecture\n");
    const before = await snapshotTree(target);

    const result = doctor(target);
    assert.equal(result.status, 1);

    const after = await snapshotTree(target);
    assert.deepEqual(after, before);
  });
});
