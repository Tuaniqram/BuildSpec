import { workspaceReadFile, workspaceReaddir, workspaceStat } from "./workspace-filesystem.js";
import path from "node:path";
import { validateProjectConfigFile } from "./config-validation.js";
import { runDiagnostics } from "./workspace-diagnostics.js";

const ARTIFACTS = [
  { path: ".architect/PROJECT_CONTEXT.md", category: "project", required: true },
  { path: ".architect/START_HERE.md", category: "onboarding", required: false },
  { path: ".architect/requirements/PRD.md", category: "requirements", required: false },
  { path: ".architect/requirements/USER_STORIES.md", category: "requirements", required: false },
  { path: ".architect/architecture/ARCHITECTURE.md", category: "architecture", required: false },
  { path: ".architect/implementation/IMPLEMENTATION_PLAN.md", category: "implementation", required: false },
  { path: ".architect/audits/ARCHITECTURE_AUDIT.md", category: "audit", required: false },
  { path: ".architect/database/DATABASE_DESIGN.md", category: "database", required: false },
  { path: ".architect/database/ERD.mmd", category: "database", required: false },
  { path: ".architect/api/API_SPECIFICATION.md", category: "api", required: false },
  { path: ".architect/security/THREAT_MODEL.md", category: "security", required: false },
  { path: ".architect/infrastructure/DEPLOYMENT.md", category: "infrastructure", required: false }
];

function display(file) {
  return file.replace(/\\/g, "/");
}

function normalize(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function readAdrMetadata(content) {
  const metadata = {};
  for (const line of content.split(/\r?\n/)) {
    const match = line.match(/^\s*-\s*([A-Za-z][A-Za-z /-]*?)\s*:\s*(.*)$/);
    if (match) {
      const key = match[1].trim().toLowerCase().replace(/\s+/g, " ");
      if (!(key in metadata)) metadata[key] = match[2].trim();
    }
  }
  const title = content.match(/^#\s+(.+)$/m)?.[1]?.trim() || null;
  return { ...metadata, title };
}

async function collectDecisions(target, diagnostics) {
  const directory = ".architect/decisions";
  let entries;
  try {
    entries = await workspaceReaddir(target, directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === "EWORKSPACEBOUNDARY") diagnostics.push({
      severity: "ERROR", scope: "filesystem", category: null, target: directory,
      problem: "Decision directory resolves outside the workspace and was not scanned.",
      why: "BuildSpec limits workspace inspection to paths contained by the project root.",
      fix: "Replace the external symbolic link with a directory inside the workspace."
    });
    return [];
  }

  const names = entries
    .filter((entry) => entry.isFile() && /^ADR-\d+.*\.md$/i.test(entry.name))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));

  const decisions = [];
  for (const name of names) {
    const relative = path.posix.join(".architect", "decisions", name);
    let content;
    try {
      content = await workspaceReadFile(target, path.posix.join(directory, name), "utf8");
    } catch {
      decisions.push({ id: name.match(/^ADR-\d+/i)?.[0].toUpperCase() || name, title: name, path: relative, status: "unreadable" });
      continue;
    }
    const metadata = readAdrMetadata(content);
    decisions.push({
      id: name.match(/^ADR-\d+/i)?.[0].toUpperCase() || name,
      title: metadata.title || name,
      path: relative,
      status: normalize(metadata.status) || "unspecified",
      approver: metadata.approver || null
    });
  }
  return decisions;
}

/**
 * Build a deterministic, read-only inventory of a BuildSpec workspace.
 * File presence is inventory only; it is never interpreted as implementation progress.
 */
export async function collectProjectInventory(target) {
  const absoluteTarget = path.resolve(target);
  const workspaceInitialized = await isDirectory(absoluteTarget, ".architect");
  const configResult = await validateProjectConfigFile(absoluteTarget).catch((error) => ({
    status: "unreadable",
    errors: [error.message]
  }));

  const artifacts = [];
  const artifactDiagnostics = [];
  for (const artifact of ARTIFACTS) {
    let state = "missing";
    try {
      state = (await workspaceStat(absoluteTarget, artifact.path)).isFile() ? "found" : "missing";
    } catch (error) {
      if (error.code === "EWORKSPACEBOUNDARY") {
        state = "unsafe";
        artifactDiagnostics.push({
          severity: "ERROR", scope: "filesystem", category: null, target: artifact.path,
          problem: "Artifact path resolves outside the workspace and was not read.",
          why: "BuildSpec limits workspace inspection to paths contained by the project root.",
          fix: "Replace the external symbolic link with a workspace-contained file."
        });
      }
    }
    artifacts.push({ path: artifact.path, category: artifact.category, required: artifact.required, state });
  }

  const decisions = await collectDecisions(absoluteTarget, artifactDiagnostics);
  const diagnosticsResult = await runDiagnostics(absoluteTarget);
  const config = configResult.status === "valid" ? configResult.data : null;

  const decisionsByStatus = {};
  for (const decision of decisions) {
    decisionsByStatus[decision.status] = (decisionsByStatus[decision.status] || 0) + 1;
  }

  return {
    schema_version: 1,
    project: {
      name: config?.project?.name ?? null,
      stage: config?.project?.stage ?? null,
      status: config?.project?.status ?? null,
      configuration: configResult.status
    },
    workspace: {
      path: display(absoluteTarget),
      initialized: workspaceInitialized
    },
    summary: {
      artifacts_total: artifacts.length,
      artifacts_found: artifacts.filter((artifact) => artifact.state === "found").length,
      artifacts_missing: artifacts.filter((artifact) => artifact.state !== "found").length,
      artifacts_unsafe: artifacts.filter((artifact) => artifact.state === "unsafe").length,
      decisions_total: decisions.length,
      decisions_by_status: decisionsByStatus
    },
    artifacts,
    decisions,
    diagnostics: [...diagnosticsResult.diagnostics, ...artifactDiagnostics].map((diagnostic) => ({
      severity: diagnostic.severity,
      scope: diagnostic.scope,
      category: diagnostic.category ?? null,
      target: diagnostic.target,
      problem: diagnostic.problem,
      why: diagnostic.why ?? null,
      fix: diagnostic.fix ?? null
    }))
  };
}

async function isDirectory(target, relativePath) {
  try {
    return (await workspaceStat(target, relativePath)).isDirectory();
  } catch {
    return false;
  }
}

export function formatStatusReport(result) {
  const lines = [
    "BuildSpec Project Status",
    `Project: ${result.project.name || "(not configured)"}`,
    `Stage: ${result.project.stage || "(unknown)"}`,
    `Configuration: ${result.project.configuration}`,
    `Workspace: ${result.workspace.path}`,
    "",
    "Artifact inventory",
    `  Found: ${result.summary.artifacts_found}/${result.summary.artifacts_total}`,
    `  Missing: ${result.summary.artifacts_missing}`
  ];

  for (const artifact of result.artifacts) {
    const mark = artifact.state === "found" ? "✓" : "—";
    lines.push(`  ${mark} ${artifact.path} [${artifact.category}]`);
  }

  lines.push("", `Decision records: ${result.summary.decisions_total}`);
  if (result.decisions.length === 0) {
    lines.push("  No ADR records found.");
  } else {
    for (const decision of result.decisions) {
      lines.push(`  ${decision.id} — ${decision.title} [${decision.status}]`);
    }
  }

  const counts = { ERROR: 0, WARNING: 0, INFO: 0 };
  for (const diagnostic of result.diagnostics) {
    if (diagnostic.severity in counts) counts[diagnostic.severity] += 1;
  }
  lines.push("", "Diagnostics", `  Errors: ${counts.ERROR}  Warnings: ${counts.WARNING}  Info: ${counts.INFO}`);
  if (result.diagnostics.length > 0) {
    for (const diagnostic of result.diagnostics) {
      lines.push(`  ${diagnostic.severity}  ${diagnostic.target}: ${diagnostic.problem}`);
    }
  } else {
    lines.push("  No diagnostics.");
  }
  lines.push("", "Note: artifact presence is inventory only; it does not indicate implementation or test completion.");
  return lines.join("\n");
}
