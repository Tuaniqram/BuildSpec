function percentage(value) {
  return value === null ? "N/A" : `${value.toFixed(1)}%`;
}

export function formatTraceabilityReport(result) {
  const lines = [
    "BuildSpec Traceability",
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

  lines.push(
    "",
    "Inventory",
    `  Artifacts: ${result.summary.artifacts_total}`,
    `  Relationships: ${result.summary.relationships_valid}/${result.summary.relationships_total} valid`,
    "",
    "Coverage",
    `  Requirements: ${percentage(result.coverage.requirements.percentage)} (${result.coverage.requirements.linked}/${result.coverage.requirements.total} linked)`,
    `  Verification: ${percentage(result.coverage.verification.percentage)} (${result.coverage.verification.verified}/${result.coverage.verification.total} verified)`
  );

  const counts = { ERROR: 0, WARNING: 0 };
  for (const item of result.diagnostics) {
    if (item.severity in counts) counts[item.severity] += 1;
  }
  lines.push("", "Diagnostics", `  Errors: ${counts.ERROR}  Warnings: ${counts.WARNING}`);
  if (result.diagnostics.length === 0) {
    lines.push("  No diagnostics.");
  } else {
    for (const item of result.diagnostics) {
      lines.push(`  ${item.severity} [${item.code}] ${item.target}: ${item.problem}`);
      if (item.fix) lines.push(`    Fix: ${item.fix}`);
    }
  }

  lines.push(
    "",
    "Note: coverage measures declared valid links only; it does not prove semantic requirement satisfaction or test execution/pass status."
  );
  return lines.join("\n");
}
