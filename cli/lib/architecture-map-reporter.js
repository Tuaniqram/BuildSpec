export function formatArchitectureMap(result) {
  const lines = [
    "BuildSpec Architecture Map",
    `Manifest: ${result.manifest_status}`
  ];

  if (result.manifest_status === "missing") {
    lines.push(
      "",
      "Traceability is optional and has not been configured for this workspace.",
      "Start with templates/project/traceability.yaml and place the copy at .architect/traceability/traceability.yaml."
    );
    return lines.join("\n");
  }

  if (result.manifest_status === "invalid") {
    lines.push("", "Manifest errors");
    for (const error of result.errors || []) lines.push(`  ERROR  ${error}`);
    return lines.join("\n");
  }

  const { nodes, edges, connected_components: groups } = result.graph;
  lines.push(
    "",
    `Nodes: ${nodes.length}  Relationships: ${edges.length}  Connected groups: ${groups.length}`
  );

  if (groups.length === 0) {
    lines.push("", "No artifacts declared.");
  }

  for (const group of groups) {
    lines.push("", `${group.id} (${group.nodes.length} node(s))`);
    for (const id of group.nodes) {
      const node = nodes.find((item) => item.id === id);
      if (node) lines.push(`  ${node.id} [${node.category}] ${node.title} — ${node.source}`);
    }
    for (const edge of group.edges) {
      lines.push(`    ${edge.from} --${edge.type}--> ${edge.to}`);
    }
  }

  const errors = result.diagnostics.filter((item) => item.severity === "ERROR");
  const warnings = result.diagnostics.filter((item) => item.severity === "WARNING");
  lines.push("", `Diagnostics: ${errors.length} error(s), ${warnings.length} warning(s)`);
  for (const item of result.diagnostics) {
    lines.push(`  ${item.severity} [${item.code}] ${item.target}: ${item.problem}`);
  }
  lines.push("", "Note: groups show graph connectivity only; they do not imply implementation status or approval.");
  return lines.join("\n");
}
