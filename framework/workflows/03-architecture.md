# Workflow 03 — System Architecture

## Objective
Define the system structure and boundaries that satisfy approved requirements.

## Inputs
- Approved requirements and constraints.
- Existing repository/system baseline.
- Relevant operational, security and integration context.

## Procedure
1. Identify system actors, external systems and trust boundaries.
2. Compare suitable architecture styles against actual requirements and constraints.
3. Define components, responsibilities, interfaces and dependency direction.
4. Define data ownership, tenancy boundaries and system-of-record decisions.
5. Identify synchronous/asynchronous interactions and critical workflows.
6. Document availability, scalability, recovery and observability expectations.
7. Record alternatives, trade-offs, risks and unresolved decisions.
8. Create architecture decision records for material decisions.

## Outputs
- System architecture document and context/container diagrams where useful.
- Component responsibilities and boundaries.
- Architecture decision records.
- Architecture risks and unresolved questions.

## Approval gate
Human approval is required for architecture style, major boundaries, data ownership, tenancy, costly external services and material operational commitments.

## Completion criteria
The architecture is consistent with approved requirements, explains key trade-offs and gives implementation teams unambiguous boundaries.

## BuildSpec checks
Run `npx buildspec doctor` to find missing architecture artifacts and decisions awaiting approval.

These checks confirm structure only. They do not replace the approval gate.
