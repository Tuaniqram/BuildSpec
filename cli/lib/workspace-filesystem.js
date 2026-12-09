import { mkdir, open, readFile, readdir, realpath, stat, unlink } from "node:fs/promises";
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


/**
 * Create a new workspace file without overwriting an existing file or link.
 * The parent directory must already exist and resolve inside the workspace.
 */
export async function workspaceWriteFileExclusive(workspaceRoot, relativePath, content) {
  if (
    typeof relativePath !== "string" ||
    relativePath.length === 0 ||
    relativePath.includes(String.fromCharCode(92)) ||
    relativePath.includes(String.fromCharCode(0)) ||
    path.posix.isAbsolute(relativePath) ||
    path.win32.isAbsolute(relativePath)
  ) {
    throw boundaryError(relativePath);
  }

  const segments = relativePath.split("/");
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..") || path.posix.normalize(relativePath) !== relativePath) {
    throw boundaryError(relativePath);
  }

  const parentRelative = path.posix.dirname(relativePath);
  const filename = path.posix.basename(relativePath);
  const parent = await resolveWorkspacePath(workspaceRoot, parentRelative);
  const destination = path.join(parent, filename);
  let handle;
  let created = false;
  try {
    handle = await open(destination, "wx");
    created = true;
    await handle.writeFile(content, "utf8");
  } catch (error) {
    if (created) {
      try {
        await handle?.close();
      } catch {
        // Continue with best-effort cleanup.
      }
      handle = undefined;
      try {
        await unlink(destination);
      } catch {
        // Best-effort cleanup of a partially written new file.
      }
    }
    throw error;
  } finally {
    await handle?.close();
  }
  return destination;
}


/**
 * Create workspace directories one segment at a time, verifying each canonical
 * result remains inside the workspace. Existing internal symlinks are allowed.
 */
export async function workspaceMkdir(workspaceRoot, relativePath) {
  if (relativePath === "." || relativePath === "") return realpath(path.resolve(workspaceRoot));
  if (
    typeof relativePath !== "string" ||
    relativePath.includes(String.fromCharCode(92)) ||
    relativePath.includes(String.fromCharCode(0)) ||
    path.posix.isAbsolute(relativePath) ||
    path.win32.isAbsolute(relativePath)
  ) {
    throw boundaryError(relativePath);
  }

  const segments = relativePath.split("/");
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..") || path.posix.normalize(relativePath) !== relativePath) {
    throw boundaryError(relativePath);
  }

  const root = await realpath(path.resolve(workspaceRoot));
  let current = root;
  for (const segment of segments) {
    const candidate = path.join(current, segment);
    try {
      await mkdir(candidate);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
    const canonical = await realpath(candidate);
    if (!isWithin(root, canonical)) throw boundaryError(relativePath);
    current = canonical;
  }
  return current;
}
