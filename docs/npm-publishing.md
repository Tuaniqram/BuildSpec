# Publishing the BuildSpec CLI to npm

The CLI source and package metadata are in this repository. Publishing to npm is a separate release step and requires an npm account with permission to publish under the `@tuaniqram` scope.

## Pre-publish checklist

1. Confirm that the npm account controls the `@tuaniqram` scope. A GitHub username does not automatically grant an npm scope.
2. Confirm the package name is available: `npm view @tuaniqram/buildspec`.
3. Clone the repository and inspect the exact files included in the package.
4. Run the structural validator and unit tests.
5. Test the package contents locally with `npm pack --dry-run`.
6. Test the CLI in a clean temporary project.
7. Review the README, license, version and package metadata.

## Publish

After authenticating with npm and confirming the scope:

```bash
npm login
npm publish --access public
```

Publishing is intentionally not automated by this repository yet. Do not commit npm access tokens or other credentials.

## Verify

```bash
npm view @tuaniqram/buildspec version
npx @tuaniqram/buildspec --version
npx @tuaniqram/buildspec init my-project
```

A package version is immutable once published. Increment the version in `package.json` before each subsequent release.
