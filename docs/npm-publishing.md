# Publishing the BuildSpec CLI to npm

BuildSpec 0.2.0 includes the CLI source and npm package metadata. Publishing to npm is a separate release step and requires an npm account with permission to publish under the `@tuaniqram` scope.

## Pre-publish checklist

1. Confirm that the npm account controls the `@tuaniqram` scope. A GitHub username does not automatically grant an npm scope.
2. Confirm package availability and access: `npm view @tuaniqram/buildspec`.
3. Clone the repository and inspect the exact package contents.
4. Run all local checks:
   ```bash
   python scripts/validate-framework.py
   python -m unittest discover -s tests -v
   npm test
   npm pack --dry-run
   ```
5. Install the generated tarball into a clean temporary project and test `buildspec --version`, `buildspec init`, `buildspec doctor` and `buildspec update`.
6. Confirm the package contains the CLI, framework, templates, schemas, integration guides, documentation, agent instruction files, README and license.
7. Confirm the version is synchronized in `package.json`, `VERSION` and `templates/project/project.yaml`.

## Publish

Only after all checks pass and scope ownership is confirmed:

```bash
npm login
npm publish --access public
```

Publishing is intentionally not automated by this repository. Do not commit npm access tokens or other credentials.

## Verify

```bash
npm view @tuaniqram/buildspec version
npx @tuaniqram/buildspec --version
npx @tuaniqram/buildspec init my-project
cd my-project
npx @tuaniqram/buildspec doctor
```

A package version is immutable once published. Increment the version in `package.json` and synchronize the release metadata before each subsequent release.
