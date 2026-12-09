import { analyzeTraceability } from "./traceability-engine.js";

const compareText = (left, right) => (left < right ? -1 : left > right ? 1 : 0);

/**
 * Return weakly connected components for a directed graph. Traversal is
 * iterative and visited-set guarded, so cycles cannot recurse indefinitely.
 */
export function findConnectedComponents(nodes, edges) {
  const adjacency = new Map(nodes.map((node) => [node.id, new Set()]));
  for (const edge of edges) {
    if (!adjacency.has(edge.from) || !adjacency.has(edge.to)) continue;
    adjacency.get(edge.from).add(edge.to);
    adjacency.get(edge.to).add(edge.from);
  }

  const visited = new Set();
  const components = [];
  const orderedIds = [...adjacency.keys()].sort(compareText);

  for (const start of orderedIds) {
    if (visited.has(start)) continue;
    const stack = [start];
    const members = [];
    visited.add(start);

    while (stack.length > 0) {
      const current = stack.pop();
      members.push(current);
      const neighbors = [...adjacency.get(current)].sort((a, b) => compareText(b, a));
      for (const neighbor of neighbors) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          stack.push(neighbor);
        }
      }
    }

    members.sort((a, b) => a.localeCompare(b));
    components.push(members);
  }

  return components;
}

/**
 * Build a deterministic in-memory architecture/traceability graph.
 * Only relationships accepted by the traceability engine become graph edges.
 */
export function buildArchitectureMap(manifest) {
  const analysis = analyzeTraceability(manifest);
  const nodes = analysis.artifacts
    .map(({ id, category, title, source, anchor }) => ({ id, category, title, source, anchor: anchor ?? null }))
    .sort((a, b) => compareText(a.id, b.id) || compareText(a.category, b.category));

  const edges = analysis.relationships
    .map((relationship) => ({ ...relationship }))
    .sort((a, b) => compareText(a.from, b.from) || compareText(a.type, b.type) || compareText(a.to, b.to));

  const connectedComponents = findConnectedComponents(nodes, edges).map((ids, index) => ({
    id: `GROUP-${String(index + 1).padStart(3, "0")}`,
    nodes: ids,
    edges: edges.filter((edge) => ids.includes(edge.from) && ids.includes(edge.to))
  }));

  return {
    schema_version: 1,
    manifest_schema_version: manifest.schema_version,
    manifest_status: "valid",
    graph: {
      nodes,
      edges,
      connected_components: connectedComponents
    },
    diagnostics: analysis.diagnostics,
    has_errors: analysis.has_errors
  };
}
