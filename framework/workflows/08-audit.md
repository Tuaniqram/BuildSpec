# Workflow 08 — Architecture and Delivery Audit

## Objective
Compare the implemented system with approved requirements, architecture and technical contracts.

## Inputs
- Current repository and deployed configuration where accessible.
- Approved requirements, ADRs and technical design.
- Test results, operational evidence and known incidents.

## Procedure
1. Establish the exact commit, environment and evidence reviewed.
2. Map implemented components and data flows to approved architecture.
3. Check API, database and security behaviour against their contracts.
4. Review dependency, configuration, secret and infrastructure handling.
5. Inspect tests and CI evidence; distinguish executed checks from assumptions.
6. Identify undocumented behaviour, architecture drift and unapproved changes.
7. Assess findings by severity, likelihood, impact and supporting evidence.
8. Recommend remediation, accepted exceptions or architecture updates.
9. Re-audit material findings after remediation.

## Outputs
- Architecture audit report.
- Traceable findings with evidence and severity.
- Remediation plan and accepted exceptions.
- Updated ADRs where approved design has legitimately changed.

## Approval gate
A human owner accepts exceptions and approves changes to the intended architecture. The auditor must not approve its own high-impact recommendations.

## Completion criteria
The project owner has a clear, evidence-backed view of conformance, deviations, risks and next actions.

## BuildSpec checks
Run `npx buildspec doctor`, `npx buildspec status` and, with a traceability manifest, `npx buildspec trace --strict` and `npx buildspec map`.

These checks confirm structure only. They do not replace the approval gate.
