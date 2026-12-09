# Project Workspace

The `.architect/` workspace was created by `buildspec init`. Add only the artifacts your project needs; do not create empty directories just to match this sketch.

Suggested structure:
```text
.architect/
├── project.yaml
├── PROJECT_CONTEXT.md
├── START_HERE.md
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

Keep secrets and sensitive personal data out of this workspace. See `.architect/START_HERE.md` for the recommended first steps and `.architect/templates/` for reusable artifacts.
