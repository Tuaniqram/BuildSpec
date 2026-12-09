const CATEGORY_PREFIXES = {
  requirements: "REQ-",
  components: "COMP-",
  decisions: "ADR-",
  tasks: "TASK-",
  tests: "TEST-"
};

const RELATIONSHIP_RULES = {
  satisfied_by: { from: "requirements", to: "components" },
  governed_by: { from: "components", to: "decisions" },
  implemented_by: { from: "components", to: "tasks" },
  verified_by: { from: "tasks", to: "tests" }
};

function diagnostic(severity, code, target, problem, fix) {
  return { severity, code, target, problem, fix };
}

function roundPercent(numerator, denominator) {
  if (denominator === 0) return null;
  return Math.round((numerator / denominator) * 1000) / 10;
}

function collectArtifacts(manifest) {
  const records = [];
  for (const [category, prefix] of Object.entries(CATEGORY_PREFIXES)) {
    for (const artifact of manifest.artifacts[category] || []) {
      records.push({ ...artifact, category, prefix });
    }
  }
  return records;
}

/**
 * Validate explicit manifest identities and relationship endpoints.
 * A valid edge is a structurally well-formed declared link, not proof that
 * the source requirement is semantically satisfied or a test has passed.
 */
export function analyzeTraceability(manifest) {
  const diagnostics = [];
  const artifacts = collectArtifacts(manifest);
  const byId = new Map();

  for (const artifact of artifacts) {
    const entries = byId.get(artifact.id) || [];
    entries.push(artifact);
    byId.set(artifact.id, entries);
  }

  const duplicateIds = new Set();
  for (const [id, entries] of byId) {
    if (entries.length > 1) {
      duplicateIds.add(id);
      diagnostics.push(diagnostic(
        "ERROR",
        "TRACE_DUPLICATE_ID",
        id,
        `Artifact identifier "${id}" is declared ${entries.length} times across the manifest.`,
        "Assign a unique, stable identifier to each artifact."
      ));
    }
  }

  const validRelationships = [];
  const relationshipKeys = new Set();
  const satisfiedRequirements = new Set();
  const implementedComponents = new Set();
  const verifiedTasks = new Set();

  for (const relationship of manifest.relationships || []) {
    const { from, to, type } = relationship;
    const key = `${from}\u0000${type}\u0000${to}`;
    if (relationshipKeys.has(key)) {
      diagnostics.push(diagnostic(
        "ERROR",
        "TRACE_DUPLICATE_RELATIONSHIP",
        `${from} -> ${to}`,
        `Relationship "${type}" is declared more than once.`,
        "Keep one explicit record for each unique directed relationship."
      ));
      continue;
    }
    relationshipKeys.add(key);

    const rule = RELATIONSHIP_RULES[type];
    if (!rule) {
      diagnostics.push(diagnostic("ERROR", "TRACE_UNKNOWN_RELATIONSHIP", `${from} -> ${to}`, `Unknown relationship type "${type}".`, "Use one of: satisfied_by, governed_by, implemented_by, verified_by."));
      continue;
    }

    const fromEntries = byId.get(from) || [];
    const toEntries = byId.get(to) || [];
    if (fromEntries.length === 0 || toEntries.length === 0) {
      const missing = [fromEntries.length === 0 ? from : null, toEntries.length === 0 ? to : null].filter(Boolean);
      diagnostics.push(diagnostic(
        "ERROR",
        "TRACE_UNKNOWN_ARTIFACT",
        `${from} -> ${to}`,
        `Relationship references unknown artifact identifier(s): ${missing.join(", ")}.`,
        "Declare each endpoint in the matching artifacts category or correct the relationship."
      ));
      continue;
    }
    if (duplicateIds.has(from) || duplicateIds.has(to)) {
      diagnostics.push(diagnostic(
        "ERROR",
        "TRACE_AMBIGUOUS_ARTIFACT",
        `${from} -> ${to}`,
        "Relationship endpoint is ambiguous because an artifact identifier is duplicated.",
        "Resolve duplicate identifiers before defining relationships."
      ));
      continue;
    }

    const fromArtifact = fromEntries[0];
    const toArtifact = toEntries[0];
    if (fromArtifact.category !== rule.from || toArtifact.category !== rule.to) {
      diagnostics.push(diagnostic(
        "ERROR",
        "TRACE_INVALID_ENDPOINT_CATEGORY",
        `${from} -> ${to}`,
        `Relationship "${type}" requires ${rule.from} -> ${rule.to}, but received ${fromArtifact.category} -> ${toArtifact.category}.`,
        `Correct the relationship endpoints for "${type}" or choose the appropriate relationship type.`
      ));
      continue;
    }

    validRelationships.push({ from, to, type });
    if (type === "satisfied_by") satisfiedRequirements.add(from);
    if (type === "implemented_by") implementedComponents.add(from);
    if (type === "verified_by") verifiedTasks.add(from);
  }

  const requirements = manifest.artifacts.requirements;
  const components = manifest.artifacts.components;
  const tasks = manifest.artifacts.tasks;

  for (const requirement of requirements) {
    if (!satisfiedRequirements.has(requirement.id)) {
      diagnostics.push(diagnostic(
        "WARNING",
        "TRACE_UNLINKED_REQUIREMENT",
        requirement.id,
        "Requirement has no valid satisfied_by relationship to a component.",
        "Add an explicit satisfied_by relationship after identifying the responsible component."
      ));
    }
  }
  for (const component of components) {
    if (!implementedComponents.has(component.id)) {
      diagnostics.push(diagnostic(
        "WARNING",
        "TRACE_COMPONENT_WITHOUT_TASK",
        component.id,
        "Component has no valid implemented_by relationship to an implementation task.",
        "Add implementation tasks or record why the component is not implemented in this project scope."
      ));
    }
  }
  for (const task of tasks) {
    if (!verifiedTasks.has(task.id)) {
      diagnostics.push(diagnostic(
        "WARNING",
        "TRACE_TASK_WITHOUT_TEST",
        task.id,
        "Task has no valid verified_by relationship to a test artifact.",
        "Add a test artifact and an explicit verified_by relationship, or document why verification is not applicable."
      ));
    }
  }

  const requirementsLinked = requirements.filter((item) => satisfiedRequirements.has(item.id)).length;
  const tasksVerified = tasks.filter((item) => verifiedTasks.has(item.id)).length;
  const counts = Object.fromEntries(
    Object.entries(CATEGORY_PREFIXES).map(([category]) => [category, manifest.artifacts[category].length])
  );

  return {
    schema_version: 1,
    manifest_schema_version: manifest.schema_version,
    manifest_status: "valid",
    summary: {
      artifacts_total: artifacts.length,
      artifacts_by_category: counts,
      relationships_total: (manifest.relationships || []).length,
      relationships_valid: validRelationships.length
    },
    coverage: {
      requirements: {
        total: requirements.length,
        linked: requirementsLinked,
        unlinked: requirements.length - requirementsLinked,
        percentage: roundPercent(requirementsLinked, requirements.length)
      },
      verification: {
        total: tasks.length,
        verified: tasksVerified,
        unverified: tasks.length - tasksVerified,
        percentage: roundPercent(tasksVerified, tasks.length)
      }
    },
    artifacts,
    relationships: validRelationships,
    diagnostics,
    has_errors: diagnostics.some((item) => item.severity === "ERROR"),
    incomplete: requirementsLinked < requirements.length || tasksVerified < tasks.length
  };
}
