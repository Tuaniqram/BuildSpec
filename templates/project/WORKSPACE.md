# Project Workspace

Create a project-specific `.architect/` directory without overwriting existing files.

Suggested structure:
```text
.architect/
├── project.yaml
├── PROJECT_CONTEXT.md
├── requirements/
├── architecture/
├── decisions/
├── database/
├── api/
├── security/
├── infrastructure/
├── implementation/
└── audits/
```

Only create artifacts needed by the project. Keep secrets and sensitive personal data out of this workspace.
