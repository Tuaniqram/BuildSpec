import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile, access } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "cli", "buildspec.js");

async function makeTempProject() {
  return mkdtemp(path.join(os.tmpdir(), "buildspec-test-"));
}

test("version command reports package version", async () => {
  const output = execFileSync(process.execPath, [CLI, "--version"], { encoding: "utf8" }).trim();
  const packageJson = JSON.parse(await readFile(path.join(ROOT, "package.json"), "utf8"));
  assert.equal(output, packageJson.version);
});

test("help uses the public unscoped npm package name", () => {
  const output = execFileSync(process.execPath, [CLI, "--help"], { encoding: "utf8" });
  assert.match(output, /npx buildspec init my-project/);
  assert.doesNotMatch(output, /@tuaniqram\/buildspec/);
  assert.match(output, /npx buildspec impact <artifact-id>/);
});

test("init creates a complete workspace, prints next steps, and doctor accepts it", async () => {
  const target = await makeTempProject();
  try {
    const initOutput = execFileSync(process.execPath, [CLI, "init", target], { encoding: "utf8" });
    const required = [
      "AGENTS.md",
      "CLAUDE.md",
      ".architect/project.yaml",
      ".architect/PROJECT_CONTEXT.md",
      ".architect/framework/core/orchestrator.md",
      ".architect/framework/core/approval-policy.md",
      ".architect/templates/project/WORKSPACE.md",
      ".architect/schemas/project.schema.json",
      ".architect/integrations/generic/README.md"
    ];
    for (const relative of required) {
      await access(path.join(target, relative));
    }

    assert.match(initOutput, /Next steps:/);
    assert.match(initOutput, /npx buildspec doctor/);

    const config = await readFile(path.join(target, ".architect/project.yaml"), "utf8");
    const packageJson = JSON.parse(await readFile(path.join(ROOT, "package.json"), "utf8"));
    const escapedVersion = packageJson.version.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(config, new RegExp(`buildspec_version:\\s*"${escapedVersion}"`));

    const result = spawnSync(process.execPath, [CLI, "doctor", target], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /workspace looks healthy/i);
    assert.match(result.stdout, /PROJECT_CONTEXT\.md/);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("init is repeatable, preserves edits, and fills missing files", async () => {
  const target = await makeTempProject();
  try {
    execFileSync(process.execPath, [CLI, "init", target]);
    const customText = "# My customized agent instructions\n";
    await writeFile(path.join(target, "AGENTS.md"), customText);
    await rm(path.join(target, ".architect/framework/agents/system-architect.md"));

    execFileSync(process.execPath, [CLI, "init", target]);

    assert.equal(await readFile(path.join(target, "AGENTS.md"), "utf8"), customText);
    await access(path.join(target, ".architect/framework/agents/system-architect.md"));
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("update adds missing files without overwriting custom files", async () => {
  const target = await makeTempProject();
  try {
    execFileSync(process.execPath, [CLI, "init", target]);
    const customText = "# Keep my project-specific workflow\n";
    const customPath = path.join(target, ".architect/framework/core/orchestrator.md");
    await writeFile(customPath, customText);
    await rm(path.join(target, ".architect/templates/project/WORKSPACE.md"));
    await rm(path.join(target, ".architect/integrations/generic/README.md"));
    await rm(path.join(target, ".architect/PROJECT_CONTEXT.md"));
    await rm(path.join(target, ".architect/project.yaml"));
    await rm(path.join(target, "CLAUDE.md"));

    execFileSync(process.execPath, [CLI, "update", target]);

    assert.equal(await readFile(customPath, "utf8"), customText);
    await access(path.join(target, ".architect/templates/project/WORKSPACE.md"));
    await access(path.join(target, ".architect/integrations/generic/README.md"));
    await access(path.join(target, ".architect/PROJECT_CONTEXT.md"));
    await access(path.join(target, ".architect/project.yaml"));
    await access(path.join(target, "CLAUDE.md"));
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("doctor fails clearly when the workspace is incomplete", async () => {
  const target = await makeTempProject();
  try {
    const result = spawnSync(process.execPath, [CLI, "doctor", target], { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stdout, /workspace is incomplete/i);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});

test("update refuses to run without an initialized workspace", async () => {
  const target = await makeTempProject();
  try {
    const result = spawnSync(process.execPath, [CLI, "update", target], { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /No \.architect workspace found/);
    assert.match(result.stderr, /npx buildspec init/);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
});
