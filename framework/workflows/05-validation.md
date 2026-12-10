# Workflow 05 — Architecture and Specification Validation

## Objective
Find contradictions, omissions and risks before implementation begins.

## Inputs
- Requirements and traceability records.
- Architecture, ADRs and technical design artifacts.
- Security, deployment and operational assumptions.

## Procedure
1. Check every requirement has an owner, status and acceptance criterion.
2. Trace requirements to architecture components and technical contracts.
3. Check data model, API and security designs for consistency.
4. Review trust boundaries, authorization paths and sensitive data handling.
5. Challenge assumptions about scale, availability, cost and external dependencies.
6. Identify missing error paths, recovery behaviour and operational responsibilities.
7. Classify findings by severity, evidence and recommended action.
8. Revalidate after material changes.

## Outputs
- Validation report.
- Traceability matrix.
- Risks, contradictions and remediation actions.
- Approval recommendation: pass, conditional or blocked.

## Approval gate
A human owner accepts residual risks and approves unresolved trade-offs. A validation report is not an approval by itself.

## Completion criteria
No unresolved critical contradiction or unapproved high-impact decision remains hidden from the project owner.

## BuildSpec checks
Run `npx buildspec doctor`. If the project uses a traceability manifest (`.architect/traceability/traceability.yaml`), run `npx buildspec trace` and review every diagnostic.

These checks confirm structure only. They do not replace the approval gate.
