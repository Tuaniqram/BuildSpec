#!/usr/bin/env node
import { cp, mkdir, readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { validateProjectConfigFile } from "./lib/config-validation.js";

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packageJson = JSON.parse(await readFile(path.join(PACKAGE_ROOT, "package.json"), "utf8"));
const VERSION = packageJson.version;
const args = process.argv.slice(2);
const command = args[0] || "help";
const targetArg = args[1] || ".";
const target = path.resolve(process.cwd(), targetArg);

function help() {
  console.log(`
BuildSpec ${VERSION} — Build with a blueprint.

Usage:
  npx buildspec init [directory]
  npx buildspec doctor [directory]
  npx buildspec update [directory]
  npx buildspec --version

Commands:
  init      Add BuildSpec instructions, templates and project workspace.
  doctor    Check that the BuildSpec workspace has its essential files.
  update    Add missing framework files without overwriting project edits.

Quick start:
  npx buildspec init my-project
  cd my-project
  npx buildspec doctor

Documentation: https://github.com/Tuaniqram/BuildSpec
`);
}

async function exists(file) {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}

/**
 * Copy a file or recursively merge a directory, adding only missing files.
 * Existing files are deliberately never overwritten.
 */
async function copyMissing(source, destination, relative = "") {
  const sourceStat = await stat(source);

  if (sourceStat.isDirectory()) {
    await mkdir(destination, { recursive: true });
    let added = 0;
    const entries = await readdir(source, { withFileTypes: true });

    for (const entry of entries) {
      if (entry.isSymbolicLink()) {
        console.log(`  ! Skipped symbolic link: ${path.join(relative, entry.name)}`);
        continue;
      }
      added += await copyMissing(
        path.join(source, entry.name),
        path.join(destination, entry.name),
        path.join(relative, entry.name)
      );
    }
    return added;
  }

  if (await exists(destination)) {
    const existing = await readFile(destination);
    const incoming = await readFile(source);
    if (!existing.equals(incoming)) {
      console.log(`  ! Preserved modified file: ${relative}`);
    }
    return 0;
  }

  await mkdir(path.dirname(destination), { recursive: true });
  await cp(source, destination);
  console.log(`  + ${relative}`);
  return 1;
}

async function init() {
  await mkdir(target, { recursive: true });

  const entries = [
    ["AGENTS.md", path.join(PACKAGE_ROOT, "AGENTS.md")],
    ["CLAUDE.md", path.join(PACKAGE_ROOT, "CLAUDE.md")],
    [".architect/framework", path.join(PACKAGE_ROOT, "framework")],
    [".architect/templates", path.join(PACKAGE_ROOT, "templates")],
    [".architect/schemas", path.join(PACKAGE_ROOT, "schemas")],
    [".architect/integrations", path.join(PACKAGE_ROOT, "integrations")],
    [".architect/PROJECT_CONTEXT.md", path.join(PACKAGE_ROOT, "templates", "project", "PROJECT_CONTEXT.md")]
  ];

  let added = 0;
  for (const [relative, source] of entries) {
    added += await copyMissing(source, path.join(target, relative), relative);
  }

  const projectConfig = path.join(target, ".architect", "project.yaml");
  added += await copyMissing(
    path.join(PACKAGE_ROOT, "templates", "project", "project.yaml"),
    projectConfig,
    ".architect/project.yaml"
  );

  console.log(`\nBuildSpec initialized in ${target}. Added ${added} files.`);
  console.log("\nNext steps:");
  console.log("  1. Edit .architect/project.yaml and .architect/PROJECT_CONTEXT.md.");
  console.log("  2. Run: npx buildspec doctor");
  console.log("  3. Ask your coding agent to read AGENTS.md and follow .architect/framework/workflows/01-initialize.md.");
  console.log("\nGuides: https://github.com/Tuaniqram/BuildSpec/tree/main/docs");
}

async function doctor() {
  const required = [
    "AGENTS.md",
    ".architect/project.yaml",
    ".architect/PROJECT_CONTEXT.md",
    ".architect/framework/core/orchestrator.md",
    ".architect/framework/core/approval-policy.md",
    ".architect/templates/project/WORKSPACE.md",
    ".architect/schemas/project.schema.json",
    ".architect/integrations/generic/README.md"
  ];

  let missingFiles = false;
  for (const relative of required) {
    const ok = await exists(path.join(target, relative));
    console.log(`${ok ? "✓" : "✗"} ${relative}`);
    if (!ok) missingFiles = true;
  }

  let invalidConfig = false;
  const config = await validateProjectConfigFile(target);
  if (config.status === "invalid") {
    console.log("\nConfiguration (.architect/project.yaml):");
    for (const error of config.errors) {
      console.log(`✗ ${error}`);
    }
    invalidConfig = true;
  } else if (config.status === "valid") {
    console.log("✓ .architect/project.yaml configuration is valid");
  }

  if (missingFiles || invalidConfig) {
    if (missingFiles) {
      console.log("\nBuildSpec workspace is incomplete. Run: npx buildspec init");
    } else {
      console.log("\nBuildSpec configuration is invalid. Fix the errors above, then run: npx buildspec doctor");
    }
    process.exitCode = 1;
  } else {
    console.log("\nBuildSpec workspace looks healthy.");
    console.log("Next: review .architect/project.yaml and .architect/PROJECT_CONTEXT.md.");
  }
}

async function update() {
  if (!(await exists(path.join(target, ".architect")))) {
    console.error("No .architect workspace found. Run: npx buildspec init");
    process.exitCode = 1;
    return;
  }

  const entries = [
    ["AGENTS.md", path.join(PACKAGE_ROOT, "AGENTS.md")],
    ["CLAUDE.md", path.join(PACKAGE_ROOT, "CLAUDE.md")],
    [".architect/framework", path.join(PACKAGE_ROOT, "framework")],
    [".architect/templates", path.join(PACKAGE_ROOT, "templates")],
    [".architect/schemas", path.join(PACKAGE_ROOT, "schemas")],
    [".architect/integrations", path.join(PACKAGE_ROOT, "integrations")],
    [".architect/project.yaml", path.join(PACKAGE_ROOT, "templates", "project", "project.yaml")],
    [".architect/PROJECT_CONTEXT.md", path.join(PACKAGE_ROOT, "templates", "project", "PROJECT_CONTEXT.md")]
  ];

  let added = 0;
  for (const [relative, source] of entries) {
    added += await copyMissing(source, path.join(target, relative), relative);
  }

  console.log(`\nUpdate complete. Added ${added} missing files; existing files were preserved.`);
  console.log("Review upstream changes manually before adopting them over customized project files.");
}

if (command === "--version" || command === "-v") {
  console.log(VERSION);
} else if (command === "help" || command === "--help" || command === "-h") {
  help();
} else if (command === "init") {
  await init();
} else if (command === "doctor") {
  await doctor();
} else if (command === "update") {
  await update();
} else {
  console.error(`Unknown command: ${command}\n`);
  help();
  process.exitCode = 1;
}
