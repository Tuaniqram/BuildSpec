import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collectProjectInventory, formatStatusReport } from "../cli/lib/project-inventory.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "cli", "buildspec.js");

async function workspace() {
  const target = await mkdtemp(path.join(os.tmpdir(), "buildspec-status-"));
  execFileSync(process.execPath, [CLI, "init", target]);
  return target;
}

async function writeAt(target, relative, content) {
  const absolute = path.join(target, relative);
  await mkdir(path.dirname(absolute), { recursive: true });
  await writeFile(absolute, content);
}

test("status inventory reports project metadata and known artifacts", async () => {
  const target = await workspace();
  try {
    const result = await collectProjectInventory(target);
    assert.equal(result.schema_version, 1);
    assert.equal(result.project.name, "your-project");
    assert.equal(result.project.stage, "discovery");
    assert.equal(result.project.configuration, "valid");
    assert.equal(result.workspace.initialized, true);
    assert.ok(result.artifacts.some((item) => item.path === ".architect/PROJECT_CONTEXT.md" && item.state === "found"));
    assert.ok(result.artifacts.some((item) => item.path === ".architect/architecture/ARCHITECTURE.md" && item.state === "missing"));
    assert.equal(result.summary.decisions_total, 0);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("status discovers ADRs and reports their declared status without inferring approval", async () => {
  const target = await workspace();
  try {
    await writeAt(target, ".architect/decisions/ADR-001-auth.md", "# ADR-001: Authentication\n\n- Status: proposed\n- Approver:\n\n## Decision\nUse sessions.\n");
    await writeAt(target, ".architect/decisions/ADR-002-cache.md", "# ADR-002: Cache\n\n## Decision\nUse Redis.\n");
    const result = await collectProjectInventory(target);
    assert.equal(result.summary.decisions_total, 2);
    assert.deepEqual(result.summary.decisions_by_status, { proposed: 1, unspecified: 1 });
    assert.equal(result.decisions[0].id, "ADR-001");
    assert.equal(result.decisions[0].status, "proposed");
    assert.equal(result.decisions[0].approver, null);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("status handles invalid configuration without crashing or inventing project metadata", async () => {
  const target = await workspace();
  try {
    await writeFile(path.join(target, ".architect", "project.yaml"), "project: [invalid");
    const result = await collectProjectInventory(target);
    assert.equal(result.project.configuration, "invalid");
    assert.equal(result.project.name, null);
    assert.equal(result.project.stage, null);
    assert.ok(result.diagnostics.some((item) => item.scope === "configuration"));
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("status text output is deterministic and disclaims inferred progress", async () => {
  const target = await workspace();
  try {
    const first = formatStatusReport(await collectProjectInventory(target));
    const second = formatStatusReport(await collectProjectInventory(target));
    assert.equal(first, second);
    assert.match(first, /artifact presence is inventory only/i);
    assert.match(first, /Decision records: 0/);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("status JSON command emits a versioned machine-readable report", async () => {
  const target = await workspace();
  try {
    const result = spawnSync(process.execPath, [CLI, "status", target, "--format", "json"], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.schema_version, 1);
    assert.equal(report.project.configuration, "valid");
    assert.ok(Array.isArray(report.artifacts));
    assert.ok(Array.isArray(report.diagnostics));
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("status returns a non-zero exit code for invalid configuration", async () => {
  const target = await workspace();
  try {
    await writeFile(path.join(target, ".architect", "project.yaml"), "project: [invalid");
    const result = spawnSync(process.execPath, [CLI, "status", target], { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stdout, /Configuration: invalid/);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});


test("status and doctor do not read required workspace files through external symlinks", async (t) => {
  const target = await workspace();
  const outside = await mkdtemp(path.join(os.tmpdir(), "buildspec-outside-"));
  try {
    const externalFile = path.join(outside, "secret.md");
    await writeFile(externalFile, "external content must not be read");
    const contextFile = path.join(target, ".architect", "PROJECT_CONTEXT.md");
    await rm(contextFile);
    try {
      await symlink(externalFile, contextFile, "file");
    } catch (error) {
      if (["EPERM", "EACCES", "ENOTSUP", "EINVAL"].includes(error.code)) {
        t.skip(`Symbolic links are unavailable on this platform: ${error.code}`);
        return;
      }
      throw error;
    }

    const result = await collectProjectInventory(target);
    assert.ok(result.diagnostics.some((item) => item.target === ".architect/PROJECT_CONTEXT.md"));
    assert.notEqual(result.artifacts.find((item) => item.path === ".architect/PROJECT_CONTEXT.md")?.state, "found");
  } finally {
    await rm(target, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});

test("workspace filesystem helper rejects paths that escape the workspace", async () => {
  const target = await workspace();
  const outside = await mkdtemp(path.join(os.tmpdir(), "buildspec-outside-"));
  try {
    const { workspaceReadFile } = await import("../cli/lib/workspace-filesystem.js");
    await writeFile(path.join(outside, "outside.txt"), "do not read");
    await assert.rejects(
      workspaceReadFile(target, path.relative(target, path.join(outside, "outside.txt"))),
      (error) => error.code === "EWORKSPACEBOUNDARY"
    );
  } finally {
    await rm(target, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});


test("workspace filesystem helper rejects an external symlinked directory", async (t) => {
  const target = await workspace();
  const outside = await mkdtemp(path.join(os.tmpdir(), "buildspec-outside-"));
  try {
    const externalDirectory = path.join(outside, "linked");
    await mkdir(externalDirectory);
    await writeFile(path.join(externalDirectory, "private.md"), "external");
    const linkPath = path.join(target, ".architect", "requirements");
    await rm(linkPath, { recursive: true, force: true });
    try {
      await symlink(externalDirectory, linkPath, "junction");
    } catch (error) {
      if (["EPERM", "EACCES", "ENOTSUP", "EINVAL"].includes(error.code)) {
        t.skip(`Directory symbolic links are unavailable on this platform: ${error.code}`);
        return;
      }
      throw error;
    }

    const { workspaceReaddir } = await import("../cli/lib/workspace-filesystem.js");
    await assert.rejects(
      workspaceReaddir(target, ".architect/requirements"),
      (error) => error.code === "EWORKSPACEBOUNDARY"
    );
  } finally {
    await rm(target, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});

test("workspace filesystem helper permits a symlink whose target stays inside the workspace", async (t) => {
  const target = await workspace();
  try {
    const actual = path.join(target, ".architect", "inside.md");
    const link = path.join(target, ".architect", "inside-link.md");
    await writeFile(actual, "workspace content");
    try {
      await symlink(actual, link, "file");
    } catch (error) {
      if (["EPERM", "EACCES", "ENOTSUP", "EINVAL"].includes(error.code)) {
        t.skip(`Symbolic links are unavailable on this platform: ${error.code}`);
        return;
      }
      throw error;
    }
    const { workspaceReadFile } = await import("../cli/lib/workspace-filesystem.js");
    assert.equal(await workspaceReadFile(target, ".architect/inside-link.md"), "workspace content");
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});
