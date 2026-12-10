import { createHash } from "node:crypto";
import { cp, lstat, mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { resolveWorkspacePath, workspaceReadFile } from "./workspace-filesystem.js";

export const INSTALL_RECORD_PATH = ".architect/.buildspec-installed.json";

// Only these BuildSpec-owned folders may ever be refreshed. Project files such
// as project.yaml, PROJECT_CONTEXT.md and AGENTS.md are never replaced.
const MANAGED = /^\.architect\/(?:framework|templates|schemas|integrations)\//;

const normalize = (buffer) => buffer.toString("utf8").replace(/\r\n/g, "\n");
const hash = (text) => createHash("sha256").update(text).digest("hex");

async function exists(file) {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}

async function listFiles(source, relative, log) {
  if (!(await stat(source)).isDirectory()) return [{ source, relative }];

  const files = [];
  for (const entry of await readdir(source, { withFileTypes: true })) {
    const child = `${relative}/${entry.name}`;
    if (entry.isSymbolicLink()) {
      log(`  ! Skipped symbolic link: ${child}`);
      continue;
    }
    files.push(...await listFiles(path.join(source, entry.name), child, log));
  }
  return files;
}

/** True only for a regular, unlinked file that stays inside the workspace. */
async function isOwnFile(target, relative) {
  try {
    if ((await lstat(path.join(target, relative))).isSymbolicLink()) return false;
    await resolveWorkspacePath(target, relative);
    return true;
  } catch {
    return false;
  }
}

async function readRecord(target, log) {
  try {
    const record = JSON.parse(await workspaceReadFile(target, INSTALL_RECORD_PATH, "utf8"));
    if (record && typeof record.files === "object" && record.files !== null) return record.files;
  } catch (error) {
    if (error.code === "ENOENT") return {};
  }
  log(`  ! Could not read ${INSTALL_RECORD_PATH}; no existing file will be replaced.`);
  return {};
}

async function writeRecord(target, version, files, log) {
  const destination = path.join(target, INSTALL_RECORD_PATH);
  const sorted = Object.fromEntries(Object.entries(files).sort(([left], [right]) => (left < right ? -1 : 1)));
  const content = `${JSON.stringify({ schema_version: 1, buildspec_version: version, files: sorted }, null, 2)}\n`;

  if (await exists(destination)) {
    if (!(await isOwnFile(target, INSTALL_RECORD_PATH))) {
      log(`  ! Did not write ${INSTALL_RECORD_PATH}: it is a link or resolves outside the workspace.`);
      return;
    }
    if (normalize(await readFile(destination)) === content) return;
  } else {
    try {
      await resolveWorkspacePath(target, ".architect");
    } catch {
      log(`  ! Did not write ${INSTALL_RECORD_PATH}: .architect resolves outside the workspace.`);
      return;
    }
  }
  await writeFile(destination, content, "utf8");
}

/**
 * Add missing BuildSpec files. With `refresh`, also replace a managed file that
 * still matches what BuildSpec last installed, ignoring line endings. A file
 * with no record, or one the user changed, is preserved.
 */
export async function installFiles(target, entries, { version, refresh = false, log = console.log }) {
  const recorded = await readRecord(target, log);
  let added = 0;
  let updated = 0;

  for (const [entryRelative, entrySource] of entries) {
    for (const { source, relative } of await listFiles(entrySource, entryRelative, log)) {
      const destination = path.join(target, relative);
      const managed = MANAGED.test(relative);

      if (!(await exists(destination))) {
        await mkdir(path.dirname(destination), { recursive: true });
        await cp(source, destination);
        if (managed) recorded[relative] = hash(normalize(await readFile(source)));
        log(`  + ${relative}`);
        added += 1;
        continue;
      }

      const existing = await readFile(destination);
      const current = normalize(existing);
      const incoming = normalize(await readFile(source));
      if (current === incoming) {
        if (managed) recorded[relative] = hash(incoming);
      } else if (refresh && managed && recorded[relative] === hash(current) && await isOwnFile(target, relative)) {
        const crlf = existing.includes("\r\n");
        await writeFile(destination, crlf ? incoming.replace(/\n/g, "\r\n") : incoming, "utf8");
        recorded[relative] = hash(incoming);
        log(`  ~ Updated unedited file: ${relative}`);
        updated += 1;
      } else if (managed && !recorded[relative]) {
        log(`  ! Preserved file that differs from this release (no install record): ${relative}`);
      } else {
        log(`  ! Preserved modified file: ${relative}`);
      }
    }
  }

  await writeRecord(target, version, recorded, log);
  return { added, updated };
}
