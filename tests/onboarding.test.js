import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "cli", "buildspec.js");
const INTEGRATIONS = ["claude-code", "opencode", "codex", "cursor", "github-copilot", "generic"];

async function initWorkspace() {
  const target = await mkdtemp(path.join(os.tmpdir(), "buildspec-onboarding-test-"));
  const output = execFileSync(process.execPath, [CLI, "init", target], { encoding: "utf8" });
  return { target, output };
}

async function withWorkspace(fn) {
  const { target, output } = await initWorkspace();
  try {
    await fn(target, output);
  } finally {
    await rm(target, { recursive: true, force: true });
  }
}

function doctor(target) {
  return spawnSync(process.execPath, [CLI, "doctor", target], { encoding: "utf8" });
}

test("init creates a project-local onboarding guide and surfaces it", async () => {
  await withWorkspace(async (target, output) => {
    const startHere = await readFile(path.join(target, ".architect", "START_HERE.md"), "utf8");
    assert.match(startHere, /What BuildSpec generated/);
    assert.match(startHere, /First 10 minutes/);
    assert.match(startHere, /\.architect\/project\.yaml/);
    assert.match(startHere, /\.architect\/PROJECT_CONTEXT\.md/);
    assert.match(startHere, /npx buildspec doctor/);
    assert.match(startHere, /AGENTS\.md/);
    assert.match(startHere, /requirements/i);
    assert.match(startHere, /architecture/i);

    assert.match(output, /What was created/);
    assert.match(output, /\.architect\/START_HERE\.md/);
    assert.match(output, /Next steps:/);
    assert.match(output, /npx buildspec doctor/);
  });
});

test("AGENTS.md is the canonical instruction set with required rules", async () => {
  await withWorkspace(async (target) => {
    const agents = await readFile(path.join(target, "AGENTS.md"), "utf8");
    assert.match(agents, /canonical agent instruction set/i);
    assert.match(agents, /\.architect\/project\.yaml/);
    assert.match(agents, /\.architect\/PROJECT_CONTEXT\.md/);
    assert.match(agents, /Do not invent requirements/);
    assert.match(agents, /assumptions/);
    assert.match(agents, /open questions/);
    assert.match(agents, /human approval/i);
    assert.match(agents, /Validate the implementation against/);
    assert.match(agents, /Never claim tests/);
    assert.match(agents, /Do not overwrite user customizations/);
  });
});

test("integration guides exist and reference the canonical AGENTS.md", async () => {
  await withWorkspace(async (target) => {
    const directory = path.join(target, ".architect", "integrations");
    const entries = await readdir(directory, { withFileTypes: true });
    const names = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
    for (const integration of INTEGRATIONS) {
      assert.ok(names.includes(integration), `missing integration: ${integration}`);
    }

    for (const integration of INTEGRATIONS) {
      const content = await readFile(path.join(directory, integration, "README.md"), "utf8");
      assert.match(content, /AGENTS\.md/, `${integration} must reference AGENTS.md`);
    }

    const generic = await readFile(path.join(directory, "generic", "README.md"), "utf8");
    assert.doesNotMatch(generic, /Copy the repository-root/);

    const opencode = await readFile(path.join(directory, "opencode", "README.md"), "utf8");
    assert.match(opencode, /AGENTS\.md/);
    assert.match(opencode, /instructions/);
  });
});

test("README and agent setup document OpenCode and canonical instructions", async () => {
  const readme = await readFile(path.join(ROOT, "README.md"), "utf8");
  const agentSetup = await readFile(path.join(ROOT, "docs", "agent-setup.md"), "utf8");
  assert.match(readme, /OpenCode/);
  assert.match(agentSetup, /OpenCode/);
  assert.match(agentSetup, /canonical/i);
});

test("re-initialization preserves customized START_HERE.md and AGENTS.md", async () => {
  await withWorkspace(async (target) => {
    const startHerePath = path.join(target, ".architect", "START_HERE.md");
    const agentsPath = path.join(target, "AGENTS.md");
    const customStart = "# My custom onboarding\n";
    const customAgents = "# My custom agent rules\n";
    await writeFile(startHerePath, customStart);
    await writeFile(agentsPath, customAgents);

    execFileSync(process.execPath, [CLI, "init", target], { encoding: "utf8" });

    assert.equal(await readFile(startHerePath, "utf8"), customStart);
    assert.equal(await readFile(agentsPath, "utf8"), customAgents);
  });
});

test("update adds missing START_HERE.md while preserving customized AGENTS.md", async () => {
  await withWorkspace(async (target) => {
    const startHerePath = path.join(target, ".architect", "START_HERE.md");
    const agentsPath = path.join(target, "AGENTS.md");
    const customAgents = "# Keep my agent instructions\n";
    await writeFile(agentsPath, customAgents);
    await rm(startHerePath);

    execFileSync(process.execPath, [CLI, "update", target], { encoding: "utf8" });

    assert.equal(await readFile(agentsPath, "utf8"), customAgents);
    assert.match(await readFile(startHerePath, "utf8"), /Start Here/);
  });
});

test("START_HERE.md is optional for doctor", async () => {
  await withWorkspace(async (target) => {
    await rm(path.join(target, ".architect", "START_HERE.md"));
    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.doesNotMatch(result.stdout, /✗ \.architect\/START_HERE\.md/);
    assert.doesNotMatch(result.stdout, /Required workspace file is missing/);
  });
});

test("a fresh initialized workspace passes doctor", async () => {
  await withWorkspace(async (target) => {
    const result = doctor(target);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /workspace looks healthy/i);
  });
});

test("templates documentation indexes the reusable artifacts", async () => {
  const templates = await readFile(path.join(ROOT, "docs", "templates.md"), "utf8");
  assert.match(templates, /PRD\.md/);
  assert.match(templates, /ARCHITECTURE\.md/);
  assert.match(templates, /START_HERE\.md/);
  assert.match(templates, /do not create empty artifacts/i);
});
