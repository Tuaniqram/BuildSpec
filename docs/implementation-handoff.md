# Agent Implementation Handoff

BuildSpec can generate a deterministic Markdown briefing for a coding agent from the validated project configuration and explicit traceability manifest.

## Usage

```sh
buildspec handoff
buildspec handoff ./my-project
buildspec handoff ./my-project --output .architect/implementation/AGENT_BRIEF.md
```

The default output is `.architect/implementation/HANDOFF.md`. Missing parent directories are created one segment at a time only after canonical containment checks. The command creates a new file exclusively and refuses to overwrite an existing file, including a pre-existing symlink. Pass `--force` to regenerate it. `--force` replaces only a regular file that BuildSpec generated, never another document or a symlink, and it discards manual edits to that handoff. Choose another `--output` path to keep both.

Output paths must be normalized, workspace-relative paths using forward slashes. Absolute paths, parent-directory traversal, dot segments, backslashes, and paths whose parent or canonical target resolves outside the workspace are rejected.

## Included context

- Validated project name, stage, status, and configured constraints.
- Requirements, architecture components, decisions, implementation tasks, and verification artifacts explicitly declared in the manifest.
- Requirement and verification coverage calculated from valid declared relationships.
- Structural traceability diagnostics.
- Source paths and optional anchors so the agent can inspect authoritative documents.

## Decision approval rule

An ADR is listed under **Approved Decisions** only when its source explicitly declares both `Status: accepted` and a non-empty `Approver`. Other decisions are listed as requiring review. This is a deliberately conservative convention; BuildSpec does not infer approval from filenames, relationships, or prose.

## Safety and limitations

- A missing traceability manifest is allowed. The handoff states that no manifest is configured and does not invent artifacts.
- An invalid project configuration or invalid manifest prevents generation.
- The manifest is an index; agents must read the referenced source documents before implementation.
- A relationship does not prove semantic requirement satisfaction.
- A test artifact link does not prove that the test was executed or passed.
- The handoff does not invent acceptance criteria, implementation progress, approvals, or test results.
- Consequential unresolved decisions must be escalated for human approval.
- Generation reads source artifacts and writes only the new handoff file.

The handoff is an implementation briefing, not a replacement for approved requirements, architecture decisions, or human review.