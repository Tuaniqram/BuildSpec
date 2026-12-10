#!/usr/bin/env node
import { cp, mkdir, readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { buildDoctorReport, formatReport, runDiagnostics } from "./lib/workspace-diagnostics.js";
import { collectProjectInventory, formatStatusReport } from "./lib/project-inventory.js";
import { TRACEABILITY_MANIFEST_PATH, loadTraceabilityManifest } from "./lib/traceability-loader.js";
import { analyzeTraceability } from "./lib/traceability-engine.js";
import { formatTraceabilityReport } from "./lib/traceability-reporter.js";
import { validateAnchors } from "./lib/anchor-validation.js";
import { checkTraceContent } from "./lib/trace-checks.js";
import { buildArchitectureMap } from "./lib/architecture-map.js";
import { formatArchitectureMap } from "./lib/architecture-map-reporter.js";
import { buildImpactAnalysis } from "./lib/impact-analysis.js";
import { formatImpactReport } from "./lib/impact-reporter.js";
import { generateImplementationHandoff } from "./lib/handoff-generator.js";
import { workspaceMkdir, workspaceWriteFileExclusive } from "./lib/workspace-filesystem.js";

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packageJson = JSON.parse(await readFile(path.join(PACKAGE_ROOT, "package.json"), "utf8"));
const VERSION = packageJson.version;
const args = process.argv.slice(2);
const command = args[0] || "help";

function help() {
  console.log(`
BuildSpec ${VERSION} — Build with a blueprint.

Usage:
  npx buildspec init [directory]
  npx buildspec doctor [directory] [--format text|json]
  npx buildspec update [directory]
  npx buildspec status [directory] [--format text|json]
  npx buildspec trace [directory] [--strict] [--format text|json]
  npx buildspec map [directory] [--format text|json]
  npx buildspec impact <artifact-id> [directory] [--format text|json]
  npx buildspec handoff [directory] [--output path]
  npx buildspec --version

Commands:
  init      Add BuildSpec instructions, templates and project workspace.
  doctor    Diagnose the BuildSpec workspace and validate project configuration.
  update    Add missing framework files without overwriting project edits.
  status    Inventory project artifacts, decisions, and diagnostics.\n  trace     Validate explicit requirement-to-test traceability links.\n  map       Explore the declared architecture and traceability graph.\n  impact    Analyze declared artifacts connected to a selected artifact.\n  handoff   Generate a safe implementation handoff for a coding agent.

Quick start:
  npx buildspec init my-project
  cd my-project
  npx buildspec doctor

Documentation: https://github.com/Tuaniqram/BuildSpec
`);
}

async function isDirectory(directory) {
  try {
    return (await stat(directory)).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Refuse a directory that does not exist, so a typo never reads as an empty
 * project. A directory without a workspace is allowed but called out on
 * stderr, which keeps JSON on stdout parseable.
 */
async function checkTarget(directory) {
  if (!(await isDirectory(directory))) {
    console.error(`Directory not found: ${directory}`);
    process.exitCode = 1;
    return false;
  }
  if (await isDirectory(path.join(directory, ".architect"))) return true;

  let ancestor = path.dirname(directory);
  while (ancestor !== path.dirname(ancestor) && !(await isDirectory(path.join(ancestor, ".architect")))) {
    ancestor = path.dirname(ancestor);
  }
  const hint = (await isDirectory(path.join(ancestor, ".architect")))
    ? `The nearest one is in ${ancestor}; run the command there or pass that directory.`
    : "Run `npx buildspec init` to create one.";
  console.error(`No BuildSpec workspace (.architect/) in ${directory}. ${hint}`);
  return true;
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

/**
 * Parse arguments for init, doctor and update. Anything unrecognized is an
 * error, so an option is never mistaken for a directory name.
 */
function parseWorkspaceArgs(name, commandArgs, { allowFormat = false } = {}) {
  let directory;
  let format = "text";

  for (let index = 0; index < commandArgs.length; index += 1) {
    const argument = commandArgs[index];
    if (allowFormat && (argument === "--format" || argument.startsWith("--format="))) {
      format = argument === "--format" ? commandArgs[++index] : argument.slice("--format=".length);
      if (!["text", "json"].includes(format)) {
        throw new Error('Expected --format to be "text" or "json".');
      }
    } else if (argument.startsWith("-")) {
      throw new Error(`Unknown ${name} option: ${argument}`);
    } else if (directory === undefined) {
      directory = argument;
    } else {
      throw new Error(`The ${name} command accepts only one directory argument.`);
    }
  }

  return { directory: path.resolve(process.cwd(), directory || "."), format };
}

async function runWorkspaceCommand(name, commandArgs, run, { allowFormat = false } = {}) {
  if (commandArgs.includes("--help") || commandArgs.includes("-h")) {
    help();
    return;
  }

  let options;
  try {
    options = parseWorkspaceArgs(name, commandArgs, { allowFormat });
  } catch (error) {
    const formatUsage = allowFormat ? " [--format text|json]" : "";
    console.error(`${error.message}
Usage: npx buildspec ${name} [directory]${formatUsage}`);
    process.exitCode = 1;
    return;
  }

  await run(options);
}

async function init({ directory: target }) {
  await mkdir(target, { recursive: true });

  const entries = [
    ["AGENTS.md", path.join(PACKAGE_ROOT, "AGENTS.md")],
    ["CLAUDE.md", path.join(PACKAGE_ROOT, "CLAUDE.md")],
    [".architect/framework", path.join(PACKAGE_ROOT, "framework")],
    [".architect/templates", path.join(PACKAGE_ROOT, "templates")],
    [".architect/schemas", path.join(PACKAGE_ROOT, "schemas")],
    [".architect/integrations", path.join(PACKAGE_ROOT, "integrations")],
    [".architect/PROJECT_CONTEXT.md", path.join(PACKAGE_ROOT, "templates", "project", "PROJECT_CONTEXT.md")],
    [".architect/START_HERE.md", path.join(PACKAGE_ROOT, "templates", "project", "START_HERE.md")]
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
  console.log("\nWhat was created:");
  console.log("  AGENTS.md, CLAUDE.md");
  console.log("  .architect/project.yaml, .architect/PROJECT_CONTEXT.md, .architect/START_HERE.md");
  console.log("  .architect/framework/, .architect/templates/, .architect/schemas/, .architect/integrations/");
  console.log("\nNext steps:");
  console.log("  0. Start here: open .architect/START_HERE.md");
  console.log("  1. Edit .architect/project.yaml and .architect/PROJECT_CONTEXT.md.");
  console.log("  2. Run: npx buildspec doctor");
  console.log("  3. Ask your coding agent to read AGENTS.md and follow .architect/framework/workflows/01-initialize.md.");
  console.log("\nGuides: https://github.com/Tuaniqram/BuildSpec/tree/main/docs");
}

async function doctor({ directory, format }) {
  const result = await runDiagnostics(directory);
  console.log(format === "json" ? JSON.stringify(buildDoctorReport(result), null, 2) : formatReport(result));
  process.exitCode = result.hasErrors ? 1 : 0;
}

function parseStatusArgs(commandArgs) {
  let directory = ".";
  let format = "text";
  let directorySeen = false;

  for (let index = 0; index < commandArgs.length; index += 1) {
    const argument = commandArgs[index];
    if (argument === "--format") {
      const value = commandArgs[index + 1];
      if (!value || !["text", "json"].includes(value)) {
        throw new Error('Expected --format to be followed by "text" or "json".');
      }
      format = value;
      index += 1;
    } else if (argument.startsWith("--format=")) {
      format = argument.slice("--format=".length);
      if (!["text", "json"].includes(format)) {
        throw new Error('Expected --format to be "text" or "json".');
      }
    } else if (argument.startsWith("-")) {
      throw new Error(`Unknown status option: ${argument}`);
    } else if (!directorySeen) {
      directory = argument;
      directorySeen = true;
    } else {
      throw new Error("Status accepts only one directory argument.");
    }
  }

  return { directory: path.resolve(process.cwd(), directory), format };
}

async function status(commandArgs) {
  let options;
  try {
    options = parseStatusArgs(commandArgs);
  } catch (error) {
    console.error(`${error.message}\nUsage: npx buildspec status [directory] [--format text|json]`);
    process.exitCode = 1;
    return;
  }

  if (!(await checkTarget(options.directory))) return;
  const result = await collectProjectInventory(options.directory);
  console.log(options.format === "json" ? JSON.stringify(result, null, 2) : formatStatusReport(result));
  if (["invalid", "unreadable"].includes(result.project.configuration)) {
    process.exitCode = 1;
  }
}

function parseTraceArgs(commandArgs) {
  let directory = ".";
  let format = "text";
  let strict = false;
  let directorySeen = false;

  for (let index = 0; index < commandArgs.length; index += 1) {
    const argument = commandArgs[index];
    if (argument === "--strict") {
      strict = true;
    } else if (argument === "--format") {
      const value = commandArgs[index + 1];
      if (!value || !["text", "json"].includes(value)) {
        throw new Error('Expected --format to be followed by "text" or "json".');
      }
      format = value;
      index += 1;
    } else if (argument.startsWith("--format=")) {
      format = argument.slice("--format=".length);
      if (!["text", "json"].includes(format)) {
        throw new Error('Expected --format to be "text" or "json".');
      }
    } else if (argument.startsWith("-")) {
      throw new Error(`Unknown trace option: ${argument}`);
    } else if (!directorySeen) {
      directory = argument;
      directorySeen = true;
    } else {
      throw new Error("Trace accepts only one directory argument.");
    }
  }

  return { directory: path.resolve(process.cwd(), directory), format, strict };
}

async function trace(commandArgs) {
  let options;
  try {
    options = parseTraceArgs(commandArgs);
  } catch (error) {
    console.error(`${error.message}\nUsage: npx buildspec trace [directory] [--strict] [--format text|json]`);
    process.exitCode = 1;
    return;
  }

  if (!(await checkTarget(options.directory))) return;
  const loaded = await loadTraceabilityManifest(options.directory);
  let result;
  if (loaded.status === "missing") {
    result = {
      schema_version: 1,
      manifest_schema_version: null,
      manifest_status: "missing",
      configured: false,
      errors: [],
      has_errors: false,
      incomplete: false
    };
    if (options.strict) {
      console.error(`--strict requires a traceability manifest at ${TRACEABILITY_MANIFEST_PATH}.`);
      process.exitCode = 1;
    }
  } else if (loaded.status !== "valid") {
    result = {
      schema_version: 1,
      manifest_schema_version: null,
      manifest_status: "invalid",
      configured: true,
      errors: loaded.errors,
      has_errors: true,
      incomplete: false
    };
  } else {
    const analysis = analyzeTraceability(loaded.data);
    const anchorDiagnostics = await validateAnchors(options.directory, loaded.data);
    const content = await checkTraceContent(options.directory, loaded.data);
    result = {
      ...analysis,
      diagnostics: [...analysis.diagnostics, ...anchorDiagnostics, ...content.undeclared, ...content.advisories],
      anchors_unresolved: anchorDiagnostics.length,
      requirements_undeclared: content.undeclared.length,
      configured: true
    };
  }

  console.log(options.format === "json" ? JSON.stringify(result, null, 2) : formatTraceabilityReport(result));
  const strictFailure = result.incomplete || result.anchors_unresolved > 0 || result.requirements_undeclared > 0;
  if (result.has_errors || (options.strict && strictFailure)) {
    process.exitCode = 1;
  }
}

function parseMapArgs(commandArgs) {
  let directory = ".";
  let format = "text";
  let directorySeen = false;

  for (let index = 0; index < commandArgs.length; index += 1) {
    const argument = commandArgs[index];
    if (argument === "--format") {
      const value = commandArgs[index + 1];
      if (!value || !["text", "json"].includes(value)) {
        throw new Error('Expected --format to be followed by "text" or "json".');
      }
      format = value;
      index += 1;
    } else if (argument.startsWith("--format=")) {
      format = argument.slice("--format=".length);
      if (!["text", "json"].includes(format)) {
        throw new Error('Expected --format to be "text" or "json".');
      }
    } else if (argument.startsWith("-")) {
      throw new Error(`Unknown map option: ${argument}`);
    } else if (!directorySeen) {
      directory = argument;
      directorySeen = true;
    } else {
      throw new Error("Map accepts only one directory argument.");
    }
  }

  return { directory: path.resolve(process.cwd(), directory), format };
}

async function map(commandArgs) {
  let options;
  try {
    options = parseMapArgs(commandArgs);
  } catch (error) {
    console.error(`${error.message}\nUsage: npx buildspec map [directory] [--format text|json]`);
    process.exitCode = 1;
    return;
  }

  if (!(await checkTarget(options.directory))) return;
  const loaded = await loadTraceabilityManifest(options.directory);
  let result;
  if (loaded.status === "missing") {
    result = {
      schema_version: 1,
      manifest_schema_version: null,
      manifest_status: "missing",
      configured: false,
      errors: [],
      has_errors: false
    };
  } else if (loaded.status !== "valid") {
    result = {
      schema_version: 1,
      manifest_schema_version: null,
      manifest_status: "invalid",
      configured: true,
      errors: loaded.errors,
      has_errors: true
    };
  } else {
    result = { ...buildArchitectureMap(loaded.data), configured: true };
  }

  console.log(options.format === "json" ? JSON.stringify(result, null, 2) : formatArchitectureMap(result));
  if (result.has_errors) process.exitCode = 1;
}

function parseImpactArgs(commandArgs) {
  const artifactId = commandArgs[0];
  if (!artifactId || artifactId.startsWith("-")) {
    throw new Error("Impact requires an artifact ID, for example REQ-001.");
  }

  let directory = ".";
  let format = "text";
  let directorySeen = false;

  for (let index = 1; index < commandArgs.length; index += 1) {
    const argument = commandArgs[index];
    if (argument === "--format") {
      const value = commandArgs[index + 1];
      if (!value || !["text", "json"].includes(value)) {
        throw new Error('Expected --format to be followed by "text" or "json".');
      }
      format = value;
      index += 1;
    } else if (argument.startsWith("--format=")) {
      format = argument.slice("--format=".length);
      if (!["text", "json"].includes(format)) {
        throw new Error('Expected --format to be "text" or "json".');
      }
    } else if (argument.startsWith("-")) {
      throw new Error(`Unknown impact option: ${argument}`);
    } else if (!directorySeen) {
      directory = argument;
      directorySeen = true;
    } else {
      throw new Error("Impact accepts one artifact ID and at most one directory argument.");
    }
  }

  return { artifactId, directory: path.resolve(process.cwd(), directory), format };
}

async function impact(commandArgs) {
  let options;
  try {
    options = parseImpactArgs(commandArgs);
  } catch (error) {
    console.error(`${error.message}\nUsage: npx buildspec impact <artifact-id> [directory] [--format text|json]`);
    process.exitCode = 1;
    return;
  }

  if (!(await checkTarget(options.directory))) return;
  const loaded = await loadTraceabilityManifest(options.directory);
  let result;
  if (loaded.status === "missing") {
    result = {
      schema_version: 1,
      report_type: "impact",
      status: "manifest_missing",
      manifest_status: "missing",
      target: null,
      summary: { related_artifacts: 0, maximum_distance: 0, isolated: false },
      related_artifacts: [],
      diagnostics: [],
      limitations: [
        "Connectivity indicates declared structural relationships, not confirmed semantic impact.",
        "A declared test relationship does not prove that a test ran or passed."
      ],
      error: "Impact analysis requires the optional traceability manifest at .architect/traceability/traceability.yaml."
    };
  } else if (loaded.status !== "valid") {
    result = {
      schema_version: 1,
      report_type: "impact",
      status: "manifest_invalid",
      manifest_status: "invalid",
      target: null,
      summary: { related_artifacts: 0, maximum_distance: 0, isolated: false },
      related_artifacts: [],
      diagnostics: loaded.errors.map((problem) => ({
        severity: "ERROR",
        code: "TRACE_MANIFEST_INVALID",
        target: ".architect/traceability/traceability.yaml",
        problem,
        fix: "Correct the manifest schema, source paths and referenced files, then rerun impact analysis."
      })),
      limitations: [
        "Connectivity indicates declared structural relationships, not confirmed semantic impact.",
        "A declared test relationship does not prove that a test ran or passed."
      ],
      error: "The traceability manifest is invalid."
    };
  } else {
    result = buildImpactAnalysis(loaded.data, options.artifactId);
  }

  console.log(options.format === "json" ? JSON.stringify(result, null, 2) : formatImpactReport(result));
  if (result.status !== "ok" && result.status !== "isolated") process.exitCode = 1;
}

function parseHandoffArgs(commandArgs) {
  let directory = ".";
  let output;
  let directorySeen = false;

  for (let index = 0; index < commandArgs.length; index += 1) {
    const argument = commandArgs[index];
    if (argument === "--output") {
      const value = commandArgs[index + 1];
      if (!value || value.startsWith("-")) {
        throw new Error('Expected --output to be followed by a workspace-relative path.');
      }
      output = value;
      index += 1;
    } else if (argument.startsWith("--output=")) {
      output = argument.slice("--output=".length);
      if (!output) throw new Error("Expected a non-empty --output path.");
    } else if (argument.startsWith("-")) {
      throw new Error(`Unknown handoff option: ${argument}`);
    } else if (!directorySeen) {
      directory = argument;
      directorySeen = true;
    } else {
      throw new Error("Handoff accepts only one directory argument.");
    }
  }

  return { directory: path.resolve(process.cwd(), directory), output };
}

async function handoff(commandArgs) {
  let options;
  try {
    options = parseHandoffArgs(commandArgs);
  } catch (error) {
    console.error(`${error.message}\nUsage: npx buildspec handoff [directory] [--output path]`);
    process.exitCode = 1;
    return;
  }

  if (!(await checkTarget(options.directory))) return;
  const result = await generateImplementationHandoff(options.directory);
  if (result.status !== "valid") {
    console.error("BuildSpec could not generate the implementation handoff:");
    for (const error of result.errors) console.error(`  - ${error}`);
    process.exitCode = 1;
    return;
  }

  const outputPath = options.output || result.outputPath;
  try {
    const outputDirectory = path.posix.dirname(outputPath);
    if (outputDirectory !== ".") await workspaceMkdir(options.directory, outputDirectory);
    await workspaceWriteFileExclusive(options.directory, outputPath, result.content);
  } catch (error) {
    if (error.code === "EEXIST") {
      console.error(`Refusing to overwrite existing handoff: ${outputPath}`);
    } else if (error.code === "EWORKSPACEBOUNDARY") {
      console.error(`Unsafe handoff output path: ${outputPath}. Use a normalized path inside the workspace.`);
    } else {
      console.error(`Could not create handoff at ${outputPath}: ${error.code || error.message}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log(`Implementation handoff created: ${outputPath}`);
}

async function update({ directory: target }) {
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
    [".architect/PROJECT_CONTEXT.md", path.join(PACKAGE_ROOT, "templates", "project", "PROJECT_CONTEXT.md")],
    [".architect/START_HERE.md", path.join(PACKAGE_ROOT, "templates", "project", "START_HERE.md")]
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
  await runWorkspaceCommand("init", args.slice(1), init);
} else if (command === "doctor") {
  await runWorkspaceCommand("doctor", args.slice(1), doctor, { allowFormat: true });
} else if (command === "update") {
  await runWorkspaceCommand("update", args.slice(1), update);
} else if (command === "status") {
  await status(args.slice(1));
} else if (command === "trace") {
  await trace(args.slice(1));
} else if (command === "map") {
  await map(args.slice(1));
} else if (command === "impact") {
  await impact(args.slice(1));
} else if (command === "handoff") {
  await handoff(args.slice(1));
} else {
  console.error(`Unknown command: ${command}\n`);
  help();
  process.exitCode = 1;
}
