import { workspaceReadFile, workspaceReaddir, workspaceStat } from "./workspace-filesystem.js";
import path from "node:path";
import { SEVERITY } from "./severity.js";
import { extractReferences, resolveReference } from "./markdown-references.js";

const STAGE_ORDER = { discovery: 0, requirements: 1, architecture: 2, implementation: 3, maintenance: 4 };
const UNRESOLVED_VALUES = new Set(["", "undecided", "unknown", "tbd", "todo", "none", "n/a"]);
const PLACEHOLDERS = new Set(["", "your-project", "your project", "draft", "unknown", "undecided", "tbd", "todo"]);
const ADR_STATUSES = new Set(["proposed", "accepted", "rejected", "superseded", "deprecated"]);

const DATABASE_SIGNALS = new Set([
  "database", "db", "sql", "postgres", "postgresql", "mysql", "mariadb", "sqlite",
  "mongodb", "mongo", "dynamodb", "redis", "orm", "prisma", "sequelize", "typeorm",
  "drizzle", "sqlalchemy", "knex"
]);
const API_SIGNALS = new Set([
  "api", "rest", "restful", "graphql", "grpc", "fastapi", "django", "flask", "express",
  "nestjs", "nest", "fastify", "rails", "laravel", "spring", "next", "nextjs", "remix"
]);
const SECURITY_SIGNALS = new Set([
  "auth", "authentication", "authorization", "oauth", "oidc", "jwt", "saml",
  "security", "privacy", "pii", "rbac"
]);

const ARCHITECTURE_DIRECTORIES = [
  "requirements",
  "architecture",
  "decisions",
  "database",
  "api",
  "security",
  "infrastructure",
  "implementation",
  "audits"
];

function display(target) {
  return target.replace(/\\/g, "/");
}

function normalize(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function stageAtLeast(stage, expected) {
  const current = STAGE_ORDER[normalize(stage)];
  return current !== undefined && current >= STAGE_ORDER[expected];
}

function isUnresolved(value) {
  return UNRESOLVED_VALUES.has(normalize(value));
}

async function fileExists(target, relativePath, diagnostics) {
  try {
    return (await workspaceStat(target, relativePath)).isFile();
  } catch (error) {
    if (error.code === "EWORKSPACEBOUNDARY") diagnostics.push(diagnostic(SEVERITY.ERROR, relativePath, "Path resolves outside the workspace and was not inspected.", "BuildSpec limits workspace inspection to paths contained by the project root.", "Replace the external symbolic link with a workspace-contained path."));
    return false;
  }
}

function tokenize(list) {
  const tokens = new Set();
  if (!Array.isArray(list)) {
    return tokens;
  }
  for (const item of list) {
    if (typeof item !== "string") {
      continue;
    }
    for (const token of item.toLowerCase().split(/[^a-z0-9]+/)) {
      if (token) {
        tokens.add(token);
      }
    }
  }
  return tokens;
}

function hasSignal(tokens, signals) {
  for (const token of tokens) {
    if (signals.has(token)) {
      return true;
    }
  }
  return false;
}

function diagnostic(severity, target, problem, why, fix) {
  return { severity, category: "architecture", scope: "architecture", target: display(target), problem, why, fix };
}

function extractAdrIds(text) {
  const ids = new Set();
  const pattern = /\bADR-0*(\d+)\b/gi;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    ids.add(String(Number(match[1])));
  }
  return ids;
}

function adrIdFromFilename(name) {
  const match = name.match(/ADR-0*(\d+)/i);
  return match ? String(Number(match[1])) : null;
}

function adrLabel(id) {
  return `ADR-${id.padStart(3, "0")}`;
}

function parseMetadata(content) {
  const metadata = {};
  for (const line of content.split(/\r?\n/)) {
    const match = line.match(/^\s*-\s*([A-Za-z][A-Za-z /-]*?)\s*:\s*(.*)$/);
    if (match) {
      const key = match[1].trim().toLowerCase().replace(/\s+/g, " ");
      if (!(key in metadata)) {
        metadata[key] = match[2].trim();
      }
    }
  }
  return metadata;
}

function parseSections(content) {
  const sections = {};
  const parts = content.split(/^##\s+(.+?)\s*$/m);
  for (let index = 1; index < parts.length; index += 2) {
    const title = parts[index].trim().toLowerCase();
    sections[title] = (parts[index + 1] || "").trim();
  }
  return sections;
}

async function listAdrFiles(target, decisionsDirectory, diagnostics) {
  let entries;
  try {
    entries = await workspaceReaddir(target, decisionsDirectory, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((entry) => entry.isFile() && /^ADR-\d+.*\.md$/i.test(entry.name))
    .map((entry) => entry.name)
    .sort();
}

function checkUnresolvedDecision(config, diagnostics) {
  const stage = normalize(config?.project?.stage);
  if (stageAtLeast(stage, "architecture") && isUnresolved(config?.decisions?.architecture_style)) {
    diagnostics.push(
      diagnostic(
        SEVERITY.ERROR,
        ".architect/project.yaml",
        "Consequential architecture decision is unresolved.",
        `\`project.stage\` is "${stage}" but \`decisions.architecture_style\` is not decided. Architecture style requires an explicit human decision.`,
        "Record the approved style (for example in `.architect/decisions/`), then set `decisions.architecture_style` in `.architect/project.yaml`."
      )
    );
  }
}

async function checkStageArtifacts(target, stage, diagnostics) {
  const has = (relative) => fileExists(target, relative, diagnostics);

  if (stageAtLeast(stage, "requirements")) {
    const hasRequirements = (await has(".architect/requirements/PRD.md")) || (await has(".architect/requirements/USER_STORIES.md"));
    if (!hasRequirements) {
      diagnostics.push(
        diagnostic(
          SEVERITY.WARNING,
          ".architect/requirements/",
          "No requirements baseline found for the declared stage.",
          "The project is marked at requirements or later, but no PRD or user stories exist yet.",
          "Create `.architect/requirements/PRD.md` (or `USER_STORIES.md`) from the template, or move `project.stage` back to discovery until requirements are ready."
        )
      );
    }
  }

  if (stageAtLeast(stage, "architecture") && !(await has(".architect/architecture/ARCHITECTURE.md"))) {
    diagnostics.push(
      diagnostic(
        SEVERITY.WARNING,
        ".architect/architecture/ARCHITECTURE.md",
        "System architecture document is missing for the declared stage.",
        "Architecture decisions and component boundaries are not recorded where agents and reviewers expect them.",
        "Create `.architect/architecture/ARCHITECTURE.md` from the template, or keep `project.stage` at requirements until architecture is ready."
      )
    );
  }

  if (stageAtLeast(stage, "implementation") && !(await has(".architect/implementation/IMPLEMENTATION_PLAN.md"))) {
    diagnostics.push(
      diagnostic(
        SEVERITY.WARNING,
        ".architect/implementation/IMPLEMENTATION_PLAN.md",
        "Implementation plan is missing for the declared stage.",
        "Implementation-stage work should be traceable to bounded, approved tasks.",
        "Create `.architect/implementation/IMPLEMENTATION_PLAN.md` from the template, or move `project.stage` back until a plan exists."
      )
    );
  }

  if (normalize(stage) === "maintenance" && !(await has(".architect/audits/ARCHITECTURE_AUDIT.md"))) {
    diagnostics.push(
      diagnostic(
        SEVERITY.WARNING,
        ".architect/audits/ARCHITECTURE_AUDIT.md",
        "Architecture audit is missing for the maintenance stage.",
        "Maintenance work should be checked against the approved architecture with recorded evidence.",
        "Create `.architect/audits/ARCHITECTURE_AUDIT.md` from the template, or keep `project.stage` at implementation until an audit exists."
      )
    );
  }
}

async function checkConditionalArtifacts(target, config, stage, diagnostics) {
  const technology = tokenize(config?.constraints?.technology);
  const privacy = Array.isArray(config?.constraints?.privacy)
    ? config.constraints.privacy.filter((value) => typeof value === "string" && value.trim().length > 0)
    : [];
  const has = (relative) => fileExists(target, relative, diagnostics);

  if (hasSignal(technology, DATABASE_SIGNALS)) {
    const hasDatabase = (await has(".architect/database/DATABASE_DESIGN.md")) || (await has(".architect/database/ERD.mmd"));
    if (!hasDatabase) {
      diagnostics.push(
        diagnostic(
          SEVERITY.WARNING,
          ".architect/database/",
          "A database technology is configured but no data architecture artifact exists.",
          "Persistence choices affect data ownership, integrity and migrations, which should be recorded before implementation.",
          "Add `.architect/database/DATABASE_DESIGN.md` (and optionally `ERD.mmd`) from the templates, or remove the database entry from `constraints.technology` if it is not used."
        )
      );
    }
  }

  if (hasSignal(technology, API_SIGNALS) && !(await has(".architect/api/API_SPECIFICATION.md"))) {
    diagnostics.push(
      diagnostic(
        SEVERITY.WARNING,
        ".architect/api/API_SPECIFICATION.md",
        "An API technology is configured but no API specification exists.",
        "API contracts define request, response and error behavior that clients and agents depend on.",
        "Add `.architect/api/API_SPECIFICATION.md` from the template, or remove the API entry from `constraints.technology` if it does not apply."
      )
    );
  }

  if ((privacy.length > 0 || hasSignal(technology, SECURITY_SIGNALS)) && !(await has(".architect/security/THREAT_MODEL.md"))) {
    diagnostics.push(
      diagnostic(
        SEVERITY.WARNING,
        ".architect/security/THREAT_MODEL.md",
        "Security or privacy constraints are configured but no threat model exists.",
        "Authentication, authorization and sensitive data handling should be documented before implementation.",
        "Add `.architect/security/THREAT_MODEL.md` from the template, or remove the security/privacy signals if they do not apply."
      )
    );
  }

  const hosting = normalize(config?.constraints?.hosting);
  if (stageAtLeast(stage, "implementation") && hosting && !UNRESOLVED_VALUES.has(hosting) && !(await has(".architect/infrastructure/DEPLOYMENT.md"))) {
    diagnostics.push(
      diagnostic(
        SEVERITY.WARNING,
        ".architect/infrastructure/DEPLOYMENT.md",
        "A hosting target is configured but no deployment design exists at the implementation stage.",
        "Release, configuration and rollback behavior should be documented before deployment work begins.",
        "Add `.architect/infrastructure/DEPLOYMENT.md` from the template, or leave `constraints.hosting` undecided until a target is chosen."
      )
    );
  }
}

async function checkDecisions(target, diagnostics) {
  const decisionsDirectory = ".architect/decisions";
  const names = await listAdrFiles(target, decisionsDirectory, diagnostics);
  const ids = new Set();

  for (const name of names) {
    const id = adrIdFromFilename(name);
    if (id) {
      ids.add(id);
    }
  }

  for (const name of names) {
    const relative = path.posix.join(".architect", "decisions", name);
    let content;
    try {
      content = await workspaceReadFile(target, path.posix.join(decisionsDirectory, name), "utf8");
    } catch (error) {
      if (error.code === "EWORKSPACEBOUNDARY") diagnostics.push(diagnostic(SEVERITY.ERROR, relative, "Decision record resolves outside the workspace and was not read.", "BuildSpec limits workspace reads to paths contained by the project root.", "Replace the external symbolic link with a workspace-contained file."));
      continue;
    }

    const metadata = parseMetadata(content);
    const sections = parseSections(content);
    const status = normalize(metadata.status);

    if (!status) {
      diagnostics.push(
        diagnostic(
          SEVERITY.WARNING,
          relative,
          "Decision record has no status.",
          "A decision without a status cannot be distinguished from a proposal or an approved choice.",
          "Add `- Status: proposed|accepted|rejected|superseded` to the decision record."
        )
      );
    } else if (!ADR_STATUSES.has(status)) {
      diagnostics.push(
        diagnostic(
          SEVERITY.WARNING,
          relative,
          `Decision record has an unknown status "${status}".`,
          "Unrecognized statuses make it unclear whether the decision is approved.",
          "Use one of: proposed, accepted, rejected, superseded, deprecated."
        )
      );
    } else if (status === "proposed") {
      diagnostics.push(
        diagnostic(
          SEVERITY.WARNING,
          relative,
          "Decision record is proposed and awaiting human approval.",
          "Consequential decisions must not be treated as approved before an authorized human accepts them.",
          "Review the decision with the approver; then set `- Status: accepted` and record the approver."
        )
      );
    } else if (status === "accepted") {
      if (!normalize(metadata.approver)) {
        diagnostics.push(
          diagnostic(
            SEVERITY.WARNING,
            relative,
            "Decision is marked accepted but has no recorded approver.",
            "An accepted decision should have approval evidence for traceability.",
            "Set `- Approver:` to the authorized human, and keep approval notes with the decision."
          )
        );
      }
      if (!sections.rationale) {
        diagnostics.push(
          diagnostic(
            SEVERITY.WARNING,
            relative,
            "Accepted decision has no rationale.",
            "Without rationale, future changes cannot evaluate whether the decision still applies.",
            "Add a `## Rationale` section explaining why this option was chosen."
          )
        );
      }
    }

    if (!sections.decision) {
      diagnostics.push(
        diagnostic(
          SEVERITY.WARNING,
          relative,
          "Decision record has no Decision section.",
          "The record does not state what was decided.",
          "Add a `## Decision` section with the chosen option."
        )
      );
    }

    for (const key of ["supersedes", "superseded by"]) {
      for (const referenced of extractAdrIds(metadata[key] || "")) {
        if (!ids.has(referenced)) {
          diagnostics.push(
            diagnostic(
              SEVERITY.WARNING,
              relative,
              `Decision references ${adrLabel(referenced)}, which was not found.`,
              "A superseded or superseding decision is missing, so the history is incomplete.",
              `Create ${adrLabel(referenced)} under .architect/decisions/ or correct the reference.`
            )
          );
        }
      }
    }
  }

  return ids;
}

async function checkProjectContextConsistency(target, config, diagnostics) {
  const relative = ".architect/PROJECT_CONTEXT.md";
  let content;
  try {
    content = await workspaceReadFile(target, relative, "utf8");
  } catch (error) {
    if (error.code === "EWORKSPACEBOUNDARY") diagnostics.push(diagnostic(SEVERITY.ERROR, relative, "Project context resolves outside the workspace and was not read.", "BuildSpec limits workspace reads to paths contained by the project root.", "Replace the external symbolic link with a workspace-contained file."));
    return;
  }

  const nameMatch = content.match(/^[ \t]*-[ \t]*Name:[ \t]*(.*)$/im);
  const stageMatch = content.match(/^[ \t]*-[ \t]*Current stage:[ \t]*(.*)$/im);

  const contextName = nameMatch ? nameMatch[1].trim() : "";
  const configName = typeof config?.project?.name === "string" ? config.project.name.trim() : "";
  if (
    contextName &&
    configName &&
    !PLACEHOLDERS.has(contextName.toLowerCase()) &&
    !PLACEHOLDERS.has(configName.toLowerCase()) &&
    contextName.toLowerCase() !== configName.toLowerCase()
  ) {
    diagnostics.push(
      diagnostic(
        SEVERITY.WARNING,
        relative,
        `Project name differs from configuration: "${contextName}" vs "${configName}".`,
        "Inconsistent project identifiers make artifacts harder to trace.",
        "Use the same project name in `.architect/PROJECT_CONTEXT.md` and `project.name` in `.architect/project.yaml`."
      )
    );
  }

  const contextStage = normalize(stageMatch ? stageMatch[1] : "");
  const configStage = normalize(config?.project?.stage);
  if (
    contextStage &&
    configStage &&
    STAGE_ORDER[contextStage] !== undefined &&
    STAGE_ORDER[configStage] !== undefined &&
    contextStage !== configStage
  ) {
    diagnostics.push(
      diagnostic(
        SEVERITY.WARNING,
        relative,
        `Current stage differs from configuration: "${contextStage}" vs "${configStage}".`,
        "Stage drives which architecture artifacts are expected.",
        "Update `.architect/PROJECT_CONTEXT.md` and `project.stage` so they agree."
      )
    );
  }
}

async function collectArchitectureFiles(target, diagnostics) {
  const files = [];

  async function walk(relative) {
    let entries;
    try {
      entries = await workspaceReaddir(target, relative, { withFileTypes: true });
    } catch (error) {
      if (error.code === "EWORKSPACEBOUNDARY") diagnostics.push(diagnostic(SEVERITY.ERROR, relative, "Architecture directory resolves outside the workspace and was not scanned.", "BuildSpec limits directory enumeration to paths contained by the project root.", "Replace the external symbolic link with a directory inside the workspace."));
      return;
    }
    entries.sort((left, right) => left.name.localeCompare(right.name));
    for (const entry of entries) {
      const childRelative = `${relative}/${entry.name}`;
      if (entry.isDirectory()) {
        await walk(childRelative);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) {
        files.push({ relative: childRelative });
      }
    }
  }

  for (const directory of ARCHITECTURE_DIRECTORIES) {
    await walk(`.architect/${directory}`);
  }

  return files;
}

async function checkArchitectureReferences(target, requiredFiles, adrIds, diagnostics) {
  const files = await collectArchitectureFiles(target, diagnostics);
  const seen = new Set();
  const seenAdr = new Set();

  for (const file of files) {
    let content;
    try {
      content = await workspaceReadFile(target, file.relative, "utf8");
    } catch (error) {
      if (error.code === "EWORKSPACEBOUNDARY") diagnostics.push(diagnostic(SEVERITY.ERROR, file.relative, "Architecture document resolves outside the workspace and was not read.", "BuildSpec limits workspace reads to paths contained by the project root.", "Replace the external symbolic link with a workspace-contained file."));
      continue;
    }

    for (const raw of extractReferences(content)) {
      const resolved = resolveReference(raw, file.relative);
      if (!resolved || requiredFiles.includes(resolved)) {
        continue;
      }
      const key = `${file.relative}->${resolved}`;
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
        if (unsafe) diagnostics.push(diagnostic(SEVERITY.ERROR, resolved, "Referenced path resolves outside the workspace and was not inspected.", "BuildSpec limits workspace inspection to paths contained by the project root.", "Replace the external symbolic link with a workspace-contained path."));
        exists = false;
      }
      if (!exists && !unsafe) {
        diagnostics.push(
          diagnostic(
            SEVERITY.WARNING,
            resolved,
            `Referenced artifact is missing (referenced from ${display(file.relative)}).`,
            "Broken references make architecture documents unreliable for humans and agents.",
            "Create the referenced artifact or update the path."
          )
        );
      }
    }

    if (!file.relative.startsWith(".architect/decisions/")) {
      for (const id of extractAdrIds(content)) {
        if (adrIds.has(id) || seenAdr.has(id)) {
          continue;
        }
        seenAdr.add(id);
        diagnostics.push(
          diagnostic(
            SEVERITY.WARNING,
            `.architect/decisions/${adrLabel(id)}.md`,
            `Referenced decision ${adrLabel(id)} was not found.`,
            "Architecture documents point to a decision record that does not exist.",
            `Create ${adrLabel(id)} under .architect/decisions/ or correct the reference.`
          )
        );
      }
    }
  }
}

export async function runArchitectureDiagnostics(target, config, options = {}) {
  const diagnostics = [];
  const requiredFiles = Array.isArray(options.requiredFiles) ? options.requiredFiles : [];

  if (!config || typeof config !== "object" || Array.isArray(config)) {
    return { ran: false, diagnostics };
  }

  const stage = normalize(config?.project?.stage);

  checkUnresolvedDecision(config, diagnostics);
  await checkStageArtifacts(target, stage, diagnostics);
  await checkConditionalArtifacts(target, config, stage, diagnostics);
  const adrIds = await checkDecisions(target, diagnostics);
  await checkProjectContextConsistency(target, config, diagnostics);
  await checkArchitectureReferences(target, requiredFiles, adrIds, diagnostics);

  return { ran: true, diagnostics };
}
