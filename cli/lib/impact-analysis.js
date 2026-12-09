import { analyzeTraceability } from "./traceability-engine.js";

const compareText = (left, right) => (left < right ? -1 : left > right ? 1 : 0);

function compareSteps(left, right) {
  return compareText(left.neighbor, right.neighbor)
    || compareText(left.relationship.type, right.relationship.type)
    || compareText(left.relationship.from, right.relationship.from)
    || compareText(left.relationship.to, right.relationship.to)
    || compareText(left.traversal_direction, right.traversal_direction);
}

/**
 * Analyze the weakly connected traceability neighborhood of one artifact.
 * Relationship direction is retained in each path step, while traversal can
 * move forward or backward across a declared relationship.
 *
 * Connectivity is structural evidence only; it does not prove semantic impact.
 *
 * Report status values:
 * - "ok":               manifest valid, target found, related artifacts returned
 * - "isolated":         manifest valid, target found, no declared relationships
 * - "unknown_target":   manifest valid, but the requested ID is not declared
 * - "manifest_invalid": manifest or its relationships contain errors
 */
export function buildImpactAnalysis(manifest, targetId) {
  const analysis = analyzeTraceability(manifest);
  const base = {
    schema_version: 1,
    report_type: "impact",
    status: "ok",
    manifest_status: "valid",
    target: null,
    summary: {
      related_artifacts: 0,
      maximum_distance: 0,
      isolated: false
    },
    related_artifacts: [],
    diagnostics: analysis.diagnostics,
    limitations: [
      "Connectivity indicates declared structural relationships, not confirmed semantic impact.",
      "A declared test relationship does not prove that a test ran or passed."
    ]
  };

  if (analysis.has_errors) {
    return {
      ...base,
      status: "manifest_invalid",
      manifest_status: "invalid",
      diagnostics: analysis.diagnostics,
      error: "Traceability relationships contain errors; resolve them before impact analysis."
    };
  }

  const matches = analysis.artifacts.filter((artifact) => artifact.id === targetId);
  if (matches.length !== 1) {
    return {
      ...base,
      status: "unknown_target",
      error: `Unknown artifact identifier "${targetId}".`,
      diagnostics: [
        ...analysis.diagnostics,
        {
          severity: "ERROR",
          code: "IMPACT_UNKNOWN_TARGET",
          target: targetId,
          problem: `Artifact identifier "${targetId}" is not declared in the manifest.`,
          fix: "Use an exact artifact ID declared in the traceability manifest."
        }
      ]
    };
  }

  const target = matches[0];
  const artifactsById = new Map(analysis.artifacts.map((artifact) => [artifact.id, artifact]));
  const adjacency = new Map(analysis.artifacts.map((artifact) => [artifact.id, []]));

  for (const relationship of analysis.relationships) {
    adjacency.get(relationship.from).push({
      neighbor: relationship.to,
      relationship,
      traversal_direction: "forward"
    });
    adjacency.get(relationship.to).push({
      neighbor: relationship.from,
      relationship,
      traversal_direction: "reverse"
    });
  }

  for (const entries of adjacency.values()) entries.sort(compareSteps);

  const distances = new Map([[targetId, 0]]);
  const paths = new Map([[targetId, []]]);
  const queue = [targetId];

  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const current = queue[cursor];
    for (const step of adjacency.get(current) || []) {
      if (distances.has(step.neighbor)) continue;
      distances.set(step.neighbor, distances.get(current) + 1);
      paths.set(step.neighbor, [...paths.get(current), {
        ...step.relationship,
        traversal_direction: step.traversal_direction
      }]);
      queue.push(step.neighbor);
    }
  }

  const relatedArtifacts = [...distances.entries()]
    .filter(([id]) => id !== targetId)
    .map(([id, distance]) => {
      const artifact = artifactsById.get(id);
      return {
        id: artifact.id,
        category: artifact.category,
        title: artifact.title,
        source: artifact.source,
        anchor: artifact.anchor ?? null,
        distance,
        path: paths.get(id)
      };
    })
    .sort((left, right) => left.distance - right.distance || compareText(left.id, right.id));

  const maximumDistance = relatedArtifacts.reduce((maximum, artifact) => Math.max(maximum, artifact.distance), 0);

  return {
    ...base,
    status: relatedArtifacts.length === 0 ? "isolated" : "ok",
    target: {
      id: target.id,
      category: target.category,
      title: target.title,
      source: target.source,
      anchor: target.anchor ?? null
    },
    summary: {
      related_artifacts: relatedArtifacts.length,
      maximum_distance: maximumDistance,
      isolated: relatedArtifacts.length === 0
    },
    related_artifacts: relatedArtifacts
  };
}
