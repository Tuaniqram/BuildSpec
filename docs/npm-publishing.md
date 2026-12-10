# Publishing the BuildSpec CLI to npm

The public package is named `buildspec`. The GitHub repository is the source of truth for package contents and release metadata.

## Before each release

1. Confirm the npm package name and current published version:
   ```bash
   npm view buildspec version
   npm view buildspec dist-tags
   ```
2. Increment the release version in `package.json`, `VERSION`, `templates/project/project.yaml` (the generated `buildspec_version`), then update `package-lock.json` (for example with `npm install --package-lock-only`) and add a `CHANGELOG.md` entry. Do not change `schema_version` or the project schema unless the configuration contract itself changes.
3. Run the full local gate:
   ```bash
   npm run verify
   ```
   This runs the Node tests, framework validation (`scripts/validate-framework.py`), the Python tests and `npm pack --dry-run`.
4. Install the generated tarball into a clean temporary project and test `buildspec --version`, `buildspec init`, `buildspec doctor`, `buildspec update`, `buildspec status`, `buildspec trace`, `buildspec map`, `buildspec impact` (including an unknown-target case), and `buildspec handoff`. Verify that an absent manifest remains optional, a valid manifest produces deterministic reports, strict mode fails for incomplete required links, customizations are preserved, invalid configuration fails, and handoff refuses to overwrite an existing file.
5. Confirm the package contains the CLI, framework, templates, schemas, integration guides, documentation (including traceability, map, impact analysis and handoff guides), examples, agent instruction files, README and license.
6. Review the GitHub Actions validation workflow.

## Publish (automated with provenance)

Releases publish through `.github/workflows/release.yml` when a `v*` tag is pushed. The workflow verifies the tag matches `package.json`, runs `npm run verify`, and publishes with `npm publish --provenance --access public` using OIDC (`id-token: write`).

1. Ensure CI is green on `main` and the working tree is clean.
2. Create and push an annotated tag matching the release version:
   ```bash
   git tag -a v0.8.0 -m "v0.8.0"
   git push origin v0.8.0
   ```
3. The workflow publishes the package with a provenance attestation.

Configuration: this repository uses npm Trusted Publishing (OIDC) for `release.yml`; no `NPM_TOKEN` secret is required. The workflow upgrades npm to a version that supports trusted publishing. Never commit tokens.

`prepublishOnly` runs `npm run verify`, so even a manual publish re-runs the full local gate.

### Manual fallback (not recommended)

```bash
npm login
npm whoami
npm run verify
npm publish --provenance --access public
```

Publishing is a maintainer action. Do not publish from an unreviewed working tree or before CI passes.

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
- Prefer the provenance workflow; avoid untagged local publishes.
- Do not publish secrets, private project context or generated user data.
