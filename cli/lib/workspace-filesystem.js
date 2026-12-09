import { readFile, readdir, realpath, stat } from "node:fs/promises";
import path from "node:path";

function boundaryError(relative) {
  const error = new Error(`Workspace path resolves outside the workspace: ${relative}`);
  error.code = "EWORKSPACEBOUNDARY";
  return error;
}

function isWithin(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative));
}

/**
 * Resolve an existing workspace path and verify its canonical target remains
 * inside the canonical workspace root. Symlinks that stay inside are allowed.
 * This is a best-effort boundary check, not a defense against concurrent
 * filesystem mutation (TOCTOU) by another process.
 */
export async function resolveWorkspacePath(workspaceRoot, relativePath) {
  const root = await realpath(path.resolve(workspaceRoot));
  const lexical = path.resolve(root, relativePath);
  if (!isWithin(root, lexical)) {
    throw boundaryError(relativePath);
  }

  const canonical = await realpath(lexical);
  if (!isWithin(root, canonical)) {
    throw boundaryError(relativePath);
  }
  return canonical;
}

export async function workspaceStat(workspaceRoot, relativePath) {
  return stat(await resolveWorkspacePath(workspaceRoot, relativePath));
}

export async function workspaceReadFile(workspaceRoot, relativePath, options = "utf8") {
  return readFile(await resolveWorkspacePath(workspaceRoot, relativePath), options);
}

export async function workspaceReaddir(workspaceRoot, relativePath, options = { withFileTypes: true }) {
  return readdir(await resolveWorkspacePath(workspaceRoot, relativePath), options);
}
