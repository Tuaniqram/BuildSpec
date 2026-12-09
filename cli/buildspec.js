#!/usr/bin/env node
import { cp, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const VERSION = "0.2.0";
const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const command = args[0] || "help";
const targetArg = args[1] || ".";
const target = path.resolve(process.cwd(), targetArg);

function help() {
  console.log(`
BuildSpec ${VERSION} — Build with a blueprint.

Usage:
  npx @tuaniqram/buildspec init [directory]
  npx @tuaniqram/buildspec doctor [directory]
  npx @tuaniqram/buildspec update [directory]
  npx @tuaniqram/buildspec --version

Commands:
  init      Add BuildSpec instructions, templates and project workspace.
  doctor    Check that the BuildSpec workspace has its essential files.
  update    Add newly available framework files without overwriting edits.
`);
}

async function exists(file) {
  try { await stat(file); return true; } catch { return false; }
}

async function copyMissing(source, destination, relative = "") {
  let added = 0;
  const entries = await readdir(source, { withFileTypes: true });
  for (const entry of entries) {
    const rel = path.join(relative, entry.name);
    const src = path.join(source, entry.name);
    const dest = path.join(destination, entry.name);
    if (entry.isDirectory()) {
      await mkdir(dest, { recursive: true });
      added += await copyMissing(src, dest, rel);
    } else if (!(await exists(dest))) {
      await mkdir(path.dirname(dest), { recursive: true });
      await cp(src, dest);
      console.log(`  + ${rel}`);
      added++;
    } else {
      const existing = await readFile(dest);
      const incoming = await readFile(src);
      if (!existing.equals(incoming)) console.log(`  ! Preserved modified file: ${rel}`);
    }
  }
  return added;
}

async function init() {
  await mkdir(target, { recursive: true });
  const entries = [
    ["AGENTS.md", path.join(PACKAGE_ROOT, "AGENTS.md")],
    ["CLAUDE.md", path.join(PACKAGE_ROOT, "CLAUDE.md")],
    [".architect/framework", path.join(PACKAGE_ROOT, "framework")],
    [".architect/templates", path.join(PACKAGE_ROOT, "templates")],
    [".architect/schemas", path.join(PACKAGE_ROOT, "schemas")]
  ];
  let added = 0;
  for (const [relative, source] of entries) {
    const destination = path.join(target, relative);
    if (await exists(destination)) {
      console.log(`  ! Preserved existing path: ${relative}`);
      continue;
    }
    await mkdir(path.dirname(destination), { recursive: true });
    await cp(source, destination, { recursive: true, errorOnExist: true });
    console.log(`  + ${relative}`);
    added++;
  }
  const projectConfig = path.join(target, ".architect", "project.yaml");
  if (!(await exists(projectConfig))) {
    await mkdir(path.dirname(projectConfig), { recursive: true });
    await cp(path.join(PACKAGE_ROOT, "templates/project/project.yaml"), projectConfig);
    console.log("  + .architect/project.yaml");
    added++;
  }
  console.log(`\nBuildSpec initialized in ${target}. Added ${added} top-level items.`);
  console.log("Next: edit .architect/project.yaml and .architect/templates/project/PROJECT_CONTEXT.md.");
}

async function doctor() {
  const required = [
    "AGENTS.md",
    ".architect/project.yaml",
    ".architect/framework/core/orchestrator.md",
    ".architect/framework/core/approval-policy.md",
    ".architect/templates/project/PROJECT_CONTEXT.md"
  ];
  let failed = false;
  for (const relative of required) {
    const ok = await exists(path.join(target, relative));
    console.log(`${ok ? "✓" : "✗"} ${relative}`);
    if (!ok) failed = true;
  }
  if (failed) {
    console.log("\nBuildSpec workspace is incomplete. Run: npx @tuaniqram/buildspec init");
    process.exitCode = 1;
  } else {
    console.log("\nBuildSpec workspace looks healthy.");
  }
}

async function update() {
  const destinations = [
    [path.join(PACKAGE_ROOT, "framework"), path.join(target, ".architect/framework")],
    [path.join(PACKAGE_ROOT, "templates"), path.join(target, ".architect/templates")],
    [path.join(PACKAGE_ROOT, "schemas"), path.join(target, ".architect/schemas")]
  ];
  if (!(await exists(path.join(target, ".architect")))) {
    console.error("No .architect workspace found. Run: npx @tuaniqram/buildspec init");
    process.exitCode = 1;
    return;
  }
  let added = 0;
  for (const [source, destination] of destinations) {
    await mkdir(destination, { recursive: true });
    added += await copyMissing(source, destination);
  }
  console.log(`\nUpdate complete. Added ${added} missing files; existing files were preserved.`);
  console.log("Review upstream changes manually before adopting them over customized project files.");
}

if (command === "--version" || command === "-v") console.log(VERSION);
else if (command === "help" || command === "--help" || command === "-h") help();
else if (command === "init") await init();
else if (command === "doctor") await doctor();
else if (command === "update") await update();
else {
  console.error(`Unknown command: ${command}\n`);
  help();
  process.exitCode = 1;
}
