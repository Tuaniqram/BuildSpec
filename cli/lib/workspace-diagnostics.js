import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { validateProjectConfigFile } from "./config-validation.js";

export const SEVERITY = Object.freeze({
  ERROR: "ERROR",
  WARNING: "WARNING",
  INFO: "INFO"
});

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

async function inspectFile(absolutePath) {
  let info;
  try {
    info = await stat(absolutePath);
  } catch {
    return { exists: false, isFile: false };
  }

  if (!info.isFile()) {
    return { exists: true, isFile: false };
  }

  try {
    const content = await readFile(absolutePath, "utf8");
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

function stripFencedCodeBlocks(markdown) {
  const lines = markdown.split(/\r?\n/);
  let fence = null;
  const kept = [];

  for (const line of lines) {
    const match = line.match(/^\s*(`{3,}|~{3,})/);
    if (match) {
      const marker = match[1][0];
      if (!fence) {
        fence = marker;
        continue;
      }
      if (marker === fence) {
        fence = null;
        continue;
      }
    }
    if (!fence) {
      kept.push(line);
    }
  }

  return kept.join("\n");
}

function extractReferences(markdown) {
  const text = stripFencedCodeBlocks(markdown);
  const references = new Set();
  const pattern = /\[[^\]]*\]\(\s*([^)\s]+)(?:\s+"[^"]*")?\s*\)|`([^`\n]+)`/g;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    const raw = (match[1] || match[2] || "").trim();
    if (raw) {
      references.add(raw);
    }
  }

  return references;
}

function resolveReference(raw, fromRelative) {
  const reference = raw.split("#")[0].split("?")[0].trim();
  if (!reference) {
    return null;
  }
  if (/^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(reference) || reference.startsWith("#")) {
    return null;
  }
  if (/[<>*{}|]/.test(reference) || /\s/.test(reference) || reference.endsWith("/")) {
    return null;
  }

  const looksLikePath =
    reference.startsWith(".architect/") ||
    reference === "AGENTS.md" ||
    reference === "CLAUDE.md" ||
    reference.startsWith("./") ||
    reference.startsWith("../");
  if (!looksLikePath) {
    return null;
  }

  const resolved = reference.startsWith(".architect/") || reference === "AGENTS.md" || reference === "CLAUDE.md"
    ? path.posix.normalize(reference)
    : path.posix.normalize(path.posix.join(path.posix.dirname(fromRelative), reference));

  if (resolved.startsWith("..") || !path.posix.extname(resolved)) {
    return null;
  }

  return resolved;
}

async function collectReferenceDiagnostics(target) {
  const diagnostics = [];
  const seen = new Set();

  for (const fromRelative of REFERENCE_SCAN_FILES) {
    const info = await inspectFile(path.join(target, fromRelative));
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
      try {
        exists = (await stat(path.join(target, resolved))).isFile();
      } catch {
        exists = false;
      }

      if (!exists) {
        diagnostics.push({
          severity: SEVERITY.WARNING,
          scope: "reference",
          target: display(resolved),
          problem: `Referenced file is missing (referenced from ${display(fromRelative)}).`,
          why: "Broken references can mislead agents and readers into expecting guidance that is not present.",
          fix: "Restore the referenced file (for example with `npx buildspec update`) or update the reference."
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
    try {
      ok = (await stat(path.join(target, relative))).isDirectory();
    } catch {
      ok = false;
    }
    directoryResults.push({ relative, ok });
    if (!ok) {
      missingDirectories.add(relative);
      diagnostics.push({
        severity: SEVERITY.ERROR,
        scope: "directory",
        target: display(relative),
        problem: "Essential directory is missing.",
        why: "BuildSpec initialization creates this directory to organize workspace artifacts.",
        fix: UPDATE_FIX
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
    const info = await inspectFile(path.join(target, relative));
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
      state = "not-file";
      diagnostics.push({
        severity: SEVERITY.ERROR,
        scope: "file",
        target: display(relative),
        problem: "Required path is not a regular file.",
        why: "A directory, symlink or special file cannot serve as the expected artifact.",
        fix: "Replace it with the expected file, or restore it from the BuildSpec package."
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
  const configRelative = ".architect/project.yaml";
  const configFile = fileResults.find((entry) => entry.relative === configRelative);
  if (configFile && configFile.state !== "missing") {
    try {
      const result = await validateProjectConfigFile(target);
      if (result.status === "valid") {
        configValid = true;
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
  const lines = [`  ${diagnostic.severity}  ${diagnostic.target}`, `    Problem: ${diagnostic.problem}`];
  if (diagnostic.why) {
    lines.push(`    Why: ${diagnostic.why}`);
  }
  if (diagnostic.fix) {
    lines.push(`    Fix: ${diagnostic.fix}`);
  }
  return lines;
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
