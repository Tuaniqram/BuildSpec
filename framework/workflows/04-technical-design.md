# Workflow 04 — Technical Design

## Objective
Translate approved architecture into implementable technical contracts.

## Inputs
- Approved architecture and ADRs.
- Requirements and acceptance criteria.
- Selected technology constraints, if confirmed.

## Procedure
1. Design the logical data model, entities, relationships, ownership and lifecycle.
2. Define API contracts, schemas, error formats, authentication and authorization requirements.
3. Specify security controls, threat scenarios, secrets handling and audit requirements.
4. Define infrastructure topology, environments, configuration and deployment assumptions.
5. Identify migrations, integrations, background jobs and failure/retry behaviour.
6. Define observability requirements: logs, metrics, traces and operational alerts.
7. Check consistency across data, API, security and infrastructure designs.
8. Mark any design choice that is still provisional.

## Outputs
- Database design and ERD.
- API specification.
- Security/threat model.
- Deployment and infrastructure design.
- Updated ADRs and technical risks.

## Approval gate
Obtain review for authentication boundaries, sensitive data flows, destructive migrations, external data sharing and production infrastructure commitments.

## Completion criteria
Implementation can proceed against stable, reviewable contracts without inventing critical data or interface behaviour.

## BuildSpec checks
Run `npx buildspec doctor` to find missing data, API, security and deployment designs.

These checks confirm structure only. They do not replace the approval gate.
