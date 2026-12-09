function formatPath(path) {
  return path.map((step) => {
    const arrow = step.traversal_direction === "forward" ? "->" : "<-";
    return `${step.from} ${arrow} ${step.to} [${step.type}]`;
  }).join(" / ");
}

function appendDiagnostics(lines, diagnostics) {
  if (!diagnostics || diagnostics.length === 0) return;
  lines.push("");
  lines.push("Diagnostics:");
  for (const item of diagnostics) {
    lines.push(`  ${item.severity} ${item.code}: ${item.problem}`);
    if (item.fix) lines.push(`    Fix: ${item.fix}`);
  }
}

export function formatImpactReport(result) {
  const lines = ["BuildSpec Change Impact", "======================="];

  if (result.manifest_status !== "valid") {
    lines.push(`Manifest: ${result.manifest_status}`);
    if (result.error) lines.push(result.error);
    appendDiagnostics(lines, result.diagnostics);
    return lines.join("\n");
  }

  if (!result.target) {
    lines.push("Target: not found");
    if (result.error) lines.push(result.error);
    appendDiagnostics(lines, result.diagnostics);
    return lines.join("\n");
  }

  lines.push(`Target: ${result.target.id} — ${result.target.title}`);
  lines.push(`Source: ${result.target.source}`);
  lines.push(`Related artifacts: ${result.summary.related_artifacts}`);
  if (result.summary.isolated) {
    lines.push("Status: isolated (no declared relationships)");
  } else {
    lines.push(`Maximum relationship distance: ${result.summary.maximum_distance}`);
    lines.push("");
    lines.push("Potentially related artifacts:");
    for (const artifact of result.related_artifacts) {
      lines.push(`  ${artifact.id} [${artifact.category}] — ${artifact.title}`);
      lines.push(`    Source: ${artifact.source}`);
      lines.push(`    Distance: ${artifact.distance}`);
      lines.push(`    Path: ${formatPath(artifact.path)}`);
    }
  }

  appendDiagnostics(lines, result.diagnostics);

  lines.push("");
  lines.push("Interpretation: connectivity shows declared structural relationships, not confirmed semantic impact, approval, implementation progress or test completion.");
  return lines.join("\n");
}
