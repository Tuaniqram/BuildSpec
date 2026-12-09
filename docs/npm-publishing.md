# Publishing the BuildSpec CLI to npm

The public package is named `buildspec`. The GitHub repository is the source of truth for package contents and release metadata.

## Before each release

1. Confirm the npm package name and current published version:
   ```bash
   npm view buildspec version
   npm view buildspec dist-tags
   ```
2. Increment the release version in `package.json`, `VERSION`, `templates/project/project.yaml` (the generated `buildspec_version`) and version assertions in tests, then update `package-lock.json` (for example with `npm install --package-lock-only`). Do not change `schema_version` or the project schema unless the configuration contract itself changes.
3. Run all local checks:
   ```bash
   python scripts/validate-framework.py
   python -m unittest discover -s tests -v
   npm test
   npm pack --dry-run
   ```
4. Install the generated tarball into a clean temporary project and test `buildspec --version`, `buildspec init`, `buildspec doctor`, `buildspec update`, `buildspec status`, `buildspec trace`, `buildspec map`, `buildspec impact` (with a valid manifest), and `buildspec handoff`. Verify that an absent manifest remains optional, a valid manifest produces deterministic trace/map/impact reports, strict mode fails for incomplete required links, customizations are preserved, invalid configuration fails, and handoff refuses to overwrite an existing file.
5. Confirm the package contains the CLI, framework, templates, schemas, integration guides, documentation (including traceability, map, impact analysis and handoff guides), examples, agent instruction files, README and license.
6. Review the GitHub Actions validation workflow.

## Publish

Publishing is intentionally a maintainer action and is not automated by this repository. Do not commit npm access tokens or other credentials.

```bash
npm login
npm whoami
npm publish
```

For an unscoped public package, `npm publish` publishes publicly; no scoped-package access flag is required. Follow the npm account's configured two-factor authentication policy.

## Verify

```bash
npm view buildspec version
npm view buildspec bin --json
npm dist-tag ls buildspec
npx --yes buildspec@latest --version
npx --yes buildspec@latest init my-project
cd my-project
npx --yes buildspec@latest doctor
```

A published version is immutable. If a release has been published with incorrect contents, fix the source and publish a new version rather than trying to replace the existing version.

## Release safety

- Publish only from the merged release commit, after explicit maintainer approval.
- Never publish from an unreviewed working tree.
- Never publish a version until CI passes.
- Keep `latest` pointed at the stable release; use prerelease tags for experiments.
- Do not publish secrets, private project context or generated user data.
