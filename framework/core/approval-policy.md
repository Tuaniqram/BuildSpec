# Human Approval Policy

Coding agents may analyze, draft and recommend. They must pause for an authorized human decision before:

- Selecting or materially changing architecture style.
- Changing data ownership, tenant isolation or important entity relationships.
- Changing authentication, authorization or trust boundaries.
- Running destructive migrations or irreversible data operations.
- Introducing materially costly, privacy-sensitive or security-sensitive external services.
- Changing production deployment, backup or recovery strategy.

Record the decision, rationale, alternatives and approver in an ADR or decision log. Never imply approval that was not given.
