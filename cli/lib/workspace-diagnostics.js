import { workspaceReadFile, workspaceStat } from "./workspace-filesystem.js";
import { validateProjectConfigFile } from "./config-validation.js";
import { SEVERITY } from "./severity.js";
import { extractReferences, resolveReference } from "./markdown-references.js";
import { runArchitectureDiagnostics } from "./architecture-diagnostics.js";

export { SEVERITY } from "./severity.js";

export const REQUIRED_FILES = [
  "AGENTS.md",
  ".architect/project.yaml",
  ".architect/PROJECT_CONTEXT.md",
  ".architect/framework/core/orchestrator.md",
  ".architect/framework/core/approval-policy.md",
  ".architect/templates/project/WORKSPACE.md",
  ".architect/schemas/project.schema.json",
  ".architect/integrations/generic/README.md"
];

const ESSENTIAL_DIRECTORIES = [
  ".architect",
  ".architect/framework",
  ".architect/templates",
  ".architect/schemas",
  ".architect/integrations"
];

const REFERENCE_SCAN_FILES = [
  "AGENTS.md",
  "CLAUDE.md",
  ".architect/PROJECT_CONTEXT.md",
  ".architect/framework/core/orchestrator.md",
  ".architect/framework/core/approval-policy.md",
  ".architect/templates/project/WORKSPACE.md",
  ".architect/integrations/generic/README.md"
];

const UPDATE_FIX =
  "Run `npx buildspec update` to add missing framework files, or `npx buildspec init` for a new workspace. Existing files are preserved.";

function display(file) {
  return file.replace(/\\/g, "/");
}

async function inspectFile(target, relativePath) {
  let info;
  try {
    info = await workspaceStat(target, relativePath);
  } catch (error) {
    if (error.code === "EWORKSPACEBOUNDARY") return { exists: true, isFile: false, unsafe: true };
    return { exists: false, isFile: false };
  }

  if (!info.isFile()) {
    return { exists: true, isFile: false };
  }

  try {
    const content = await workspaceReadFile(target, relativePath, "utf8");
    return { exists: true, isFile: true, empty: content.trim().length === 0, content };
  } catch {
    return { exists: true, isFile: true, unreadable: true };
  }
}

function isUnderMissingDirectory(relative, missingDirectories) {
  for (const directory of missingDirectories) {
    if (relative === directory || relative.startsWith(`${directory}/`)) {
      return true;
    }
  }
  return false;
}

async function collectReferenceDiagnostics(target) {
  const diagnostics = [];
  const seen = new Set();

  for (const fromRelative of REFERENCE_SCAN_FILES) {
    const info = await inspectFile(target, fromRelative);
    if (!info.isFile || info.unreadable || info.empty || typeof info.content !== "string") {
      continue;
    }

    for (const raw of extractReferences(info.content)) {
      const resolved = resolveReference(raw, fromRelative);
      if (!resolved || REQUIRED_FILES.includes(resolved)) {
        continue;
      }

      const key = `${fromRelative}->${resolved}`;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);

      let exists = false;
      let unsafe = false;
      try {
        exists = (await workspaceStat(target, resolved)).isFile();
      } catch (error) {
        unsafe = error.code === "EWORKSPACEBOUNDARY";
        exists = false;
      }

      if (!exists) {
        diagnostics.push({
          severity: unsafe ? SEVERITY.ERROR : SEVERITY.WARNING,
          scope: "reference",
          target: display(resolved),
          problem: unsafe ? `Referenced path resolves outside the workspace (referenced from ${display(fromRelative)}); it was not accessed.` : `Referenced file is missing (referenced from ${display(fromRelative)}).`,
          why: unsafe ? "BuildSpec limits workspace inspection to paths contained by the project root." : "Broken references can mislead agents and readers into expecting guidance that is not present.",
          fix: unsafe ? "Replace the external symbolic link with a workspace-contained file or update the reference." : "Restore the referenced file (for example with `npx buildspec update`) or update the reference."
        });
      }
    }
  }

  return diagnostics;
}

export async function runDiagnostics(target) {
  const diagnostics = [];
  const checks = [];
  const missingDirectories = new Set();

  const directoryResults = [];
  for (const relative of ESSENTIAL_DIRECTORIES) {
    let ok = false;
    let unsafe = false;
    try {
      ok = (await workspaceStat(target, relative)).isDirectory();
    } catch (error) {
      unsafe = error.code === "EWORKSPACEBOUNDARY";
      ok = false;
    }
    directoryResults.push({ relative, ok });
    if (!ok) {
      missingDirectories.add(relative);
      diagnostics.push({
        severity: SEVERITY.ERROR,
        scope: "directory",
        target: display(relative),
        problem: unsafe ? "Essential directory resolves outside the workspace and was not scanned." : "Essential directory is missing.",
        why: unsafe ? "Workspace diagnostics must not enumerate directories outside the project root." : "BuildSpec initialization creates this directory to organize workspace artifacts.",
        fix: unsafe ? "Replace the external symbolic link with a real directory inside the workspace." : UPDATE_FIX
      });
    }
  }
  checks.push({
    label: "Essential directories",
    status: missingDirectories.size > 0 ? "fail" : "pass",
    detail: `${directoryResults.filter((entry) => entry.ok).length}/${ESSENTIAL_DIRECTORIES.length}`
  });

  const fileResults = [];
  for (const relative of REQUIRED_FILES) {
    const info = await inspectFile(target, relative);
    let state = "ok";

    if (!info.exists) {
      state = "missing";
      if (!isUnderMissingDirectory(relative, missingDirectories)) {
        diagnostics.push({
          severity: SEVERITY.ERROR,
          scope: "file",
          target: display(relative),
          problem: "Required workspace file is missing.",
          why: "BuildSpec agents and workflows rely on this file to keep the project context complete.",
          fix: UPDATE_FIX
        });
      }
    } else if (!info.isFile) {
      state = info.unsafe ? "unsafe" : "not-file";
      diagnostics.push({
        severity: SEVERITY.ERROR,
        scope: "file",
        target: display(relative),
        problem: info.unsafe ? "Required path resolves outside the workspace and was not read." : "Required path is not a regular file.",
        why: info.unsafe ? "Workspace diagnostics must not read files or directories outside the project root." : "A directory, symlink or special file cannot serve as the expected artifact.",
        fix: info.unsafe ? "Replace the external symbolic link with a regular workspace file or a link whose target remains inside the workspace." : "Replace it with the expected file, or restore it from the BuildSpec package."
      });
    } else if (info.unreadable) {
      state = "unreadable";
      diagnostics.push({
        severity: SEVERITY.ERROR,
        scope: "file",
        target: display(relative),
        problem: "Required file could not be read.",
        why: "BuildSpec cannot verify the file contents or configuration.",
        fix: "Check file permissions, then run `npx buildspec doctor` again."
      });
    } else if (info.empty) {
      state = "empty";
      if (relative !== ".architect/project.yaml") {
        diagnostics.push({
          severity: SEVERITY.ERROR,
          scope: "file",
          target: display(relative),
          problem: "Required file is empty.",
          why: "An empty file cannot provide the guidance or contract the workspace expects.",
          fix: "Restore the expected content. `npx buildspec update` does not overwrite existing files, so edit the file or replace it deliberately."
        });
      }
    }

    fileResults.push({ relative, state, exists: info.exists, isFile: info.isFile, content: info.content });
  }
  checks.push({
    label: "Required files",
    status: fileResults.every((entry) => entry.state === "ok") ? "pass" : "fail",
    detail: `${fileResults.filter((entry) => entry.state === "ok").length}/${REQUIRED_FILES.length}`
  });

  const agents = fileResults.find((entry) => entry.relative === "AGENTS.md");
  if (agents.state === "ok" && !agents.content.includes(".architect")) {
    diagnostics.push({
      severity: SEVERITY.WARNING,
      scope: "file",
      target: "AGENTS.md",
      problem: "AGENTS.md never points to the `.architect/` workspace.",
      why: "Agents that read this file will not learn about the project context or the approval rules.",
      fix: "Add a section telling agents to read `.architect/project.yaml`, `.architect/PROJECT_CONTEXT.md` and `.architect/framework/core/approval-policy.md` before changing code."
    });
  }

  let schemaOk = true;
  let schemaChecked = false;
  const schemaRelative = ".architect/schemas/project.schema.json";
  const schemaFile = fileResults.find((entry) => entry.relative === schemaRelative);
  if (schemaFile && schemaFile.state === "ok") {
    schemaChecked = true;
    try {
      JSON.parse(schemaFile.content);
    } catch {
      schemaOk = false;
      diagnostics.push({
        severity: SEVERITY.ERROR,
        scope: "file",
        target: display(schemaRelative),
        problem: "Workspace project schema file is not valid JSON.",
        why: "The workspace schema helps editors and tools understand configuration. BuildSpec validates configuration against the schema bundled with the installed CLI, not this workspace copy.",
        fix: "Restore `.architect/schemas/project.schema.json` from the BuildSpec package (for example `npx buildspec update`) or replace it with valid JSON."
      });
    }
  }
  checks.push({
    label: "Workspace schema file (JSON integrity)",
    status: schemaChecked ? (schemaOk ? "pass" : "fail") : "skip",
    detail: schemaChecked ? undefined : "not checked"
  });

  let configValid = false;
  let configInvalid = false;
  let configData;
  const configRelative = ".architect/project.yaml";
  const configFile = fileResults.find((entry) => entry.relative === configRelative);
  if (configFile && configFile.state !== "missing") {
    try {
      const result = await validateProjectConfigFile(target);
      if (result.status === "valid") {
        configValid = true;
        configData = result.data;
        if (result.legacy) {
          diagnostics.push({
            severity: SEVERITY.INFO,
            scope: "configuration",
            target: display(configRelative),
            problem: "No `schema_version` declared; using supported default 1 for legacy v0.3.0 compatibility.",
            why: "schema_version is optional so existing workspaces stay valid. BuildSpec will not modify or migrate your configuration.",
            fix: "Optional: add `schema_version: 1` the next time you edit the file."
          });
        }
      } else if (result.status === "invalid") {
        configInvalid = true;
        for (const error of result.errors) {
          diagnostics.push({
            severity: SEVERITY.ERROR,
            scope: "configuration",
            target: display(configRelative),
            problem: error,
            why: "Invalid configuration can stop tools or agents from reading project settings correctly.",
            fix: "Fix the reported value in `.architect/project.yaml`. See docs/configuration.md for the expected shape."
          });
        }
      }
    } catch (error) {
      configInvalid = true;
      diagnostics.push({
        severity: SEVERITY.ERROR,
        scope: "configuration",
        target: display(configRelative),
        problem: `Configuration could not be read (${error.code || error.message}).`,
        why: "BuildSpec cannot validate settings it cannot read.",
        fix: "Check file permissions, then run `npx buildspec doctor` again."
      });
    }
  }

  const referenceDiagnostics = await collectReferenceDiagnostics(target);
  diagnostics.push(...referenceDiagnostics);
  const referenceWarnings = referenceDiagnostics.filter((entry) => entry.severity === SEVERITY.WARNING).length;
  checks.push({
    label: "Artifact references",
    status: referenceWarnings > 0 ? "warn" : "pass",
    detail: referenceWarnings > 0 ? `${referenceWarnings} warning(s)` : undefined
  });

  let architectureRan = false;
  if (configValid && configData) {
    const architecture = await runArchitectureDiagnostics(target, configData, { requiredFiles: REQUIRED_FILES });
    architectureRan = architecture.ran;
    diagnostics.push(...architecture.diagnostics);
  }
  const architectureDiagnostics = diagnostics.filter((entry) => entry.category === "architecture");
  const architectureErrors = architectureDiagnostics.filter((entry) => entry.severity === SEVERITY.ERROR).length;
  const architectureWarnings = architectureDiagnostics.filter((entry) => entry.severity === SEVERITY.WARNING).length;
  checks.push({
    label: "Architecture validation",
    status: !architectureRan
      ? "skip"
      : architectureErrors > 0
        ? "fail"
        : architectureWarnings > 0
          ? "warn"
          : "pass",
    detail: !architectureRan
      ? "skipped (valid configuration required)"
      : `${architectureErrors} error(s), ${architectureWarnings} warning(s)`
  });

  const order = { ERROR: 0, WARNING: 1, INFO: 2 };
  diagnostics.sort((left, right) => order[left.severity] - order[right.severity]);

  const hasErrors = diagnostics.some((entry) => entry.severity === SEVERITY.ERROR);
  const missingFiles =
    missingDirectories.size > 0 || fileResults.some((entry) => entry.state === "missing");

  return {
    target: display(target),
    checks,
    fileResults,
    configValid,
    configInvalid,
    diagnostics,
    hasErrors,
    missingFiles
  };
}

function formatDiagnostic(diagnostic) {
  const category = diagnostic.category ? `[${diagnostic.category}] ` : "";
  const lines = [`  ${diagnostic.severity}  ${category}${diagnostic.target}`, `    Problem: ${diagnostic.problem}`];
  if (diagnostic.why) {
    lines.push(`    Why: ${diagnostic.why}`);
  }
  if (diagnostic.fix) {
    lines.push(`    Fix: ${diagnostic.fix}`);
  }
  return lines;
}

/** Versioned machine-readable form of a doctor run. File contents are never included. */
export function buildDoctorReport(result) {
  const count = (severity) => result.diagnostics.filter((entry) => entry.severity === severity).length;
  return {
    schema_version: 1,
    report_type: "doctor",
    workspace: result.target,
    configuration: result.configValid ? "valid" : result.configInvalid ? "invalid" : "not_checked",
    summary: {
      errors: count(SEVERITY.ERROR),
      warnings: count(SEVERITY.WARNING),
      info: count(SEVERITY.INFO)
    },
    checks: result.checks.map((check) => ({ label: check.label, status: check.status, detail: check.detail ?? null })),
    required_files: result.fileResults.map((file) => ({ path: display(file.relative), state: file.state })),
    diagnostics: result.diagnostics,
    has_errors: result.hasErrors
  };
}

export function formatReport(result) {
  const lines = ["BuildSpec Doctor", `Target: ${result.target}`, "", "Checks"];

  const marks = { pass: "✓", fail: "✗", warn: "!", skip: "-" };
  for (const check of result.checks) {
    const detail = check.detail ? ` (${check.detail})` : "";
    lines.push(`  ${marks[check.status] || "-"} ${check.label}${detail}`);
  }

  lines.push("", "Required files");
  for (const file of result.fileResults) {
    lines.push(`  ${file.state === "ok" ? "✓" : "✗"} ${display(file.relative)}`);
  }

  lines.push("", "Configuration (.architect/project.yaml)");
  if (result.configValid) {
    lines.push("  ✓ Configuration is valid");
  } else if (result.configInvalid) {
    lines.push("  ✗ Configuration is invalid.");
  } else {
    lines.push("  ! Not checked because the file is missing or unreadable.");
  }

  const errors = result.diagnostics.filter((entry) => entry.severity === SEVERITY.ERROR);
  const warnings = result.diagnostics.filter((entry) => entry.severity === SEVERITY.WARNING);
  const infos = result.diagnostics.filter((entry) => entry.severity === SEVERITY.INFO);

  for (const [label, entries] of [
    [`Errors (${errors.length})`, errors],
    [`Warnings (${warnings.length})`, warnings],
    [`Info (${infos.length})`, infos]
  ]) {
    if (entries.length === 0) {
      continue;
    }
    lines.push("", label);
    for (const entry of entries) {
      lines.push(...formatDiagnostic(entry));
    }
  }

  lines.push("", "Summary", `  Errors: ${errors.length}  Warnings: ${warnings.length}  Info: ${infos.length}`);

  if (result.hasErrors) {
    if (result.missingFiles) {
      lines.push("  BuildSpec workspace is incomplete. Run: npx buildspec init");
    } else if (result.configInvalid) {
      lines.push("  BuildSpec configuration is invalid. Fix the errors above, then run: npx buildspec doctor");
    } else {
      lines.push("  BuildSpec workspace has errors. Fix the errors above, then run: npx buildspec doctor");
    }
  } else {
    lines.push("  BuildSpec workspace looks healthy.");
    lines.push("  Next: review .architect/project.yaml and .architect/PROJECT_CONTEXT.md.");
  }

  return lines.join("\n");
}
