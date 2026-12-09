import path from "node:path";
import { parseDocument } from "yaml";
import { workspaceReadFile, workspaceStat } from "./workspace-filesystem.js";
import { validateTraceabilityManifest } from "./traceability-schema.js";

export const TRACEABILITY_MANIFEST_PATH = ".architect/traceability/traceability.yaml";
const ARTIFACT_CATEGORIES = ["requirements", "components", "decisions", "tasks", "tests"];

function formatYamlError(error) {
  const position = error.linePos && error.linePos[0];
  const location = position ? `:${position.line}:${position.col}` : "";
  return `${TRACEABILITY_MANIFEST_PATH}${location}: ${String(error.message || "invalid YAML").replace(/\s*\n\s*/g, " ").trim()}`;
}

export function validateTraceabilitySourcePath(source) {
  if (typeof source !== "string" || source.length === 0) {
    return "source must be a non-empty workspace-relative path";
  }
  if (source.includes("\\") || source.includes("\0")) {
    return "source must use forward slashes and must not contain null bytes";
  }
  if (path.posix.isAbsolute(source) || path.win32.isAbsolute(source)) {
    return "source must be relative to the workspace root";
  }
  const segments = source.split("/");
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) {
    return "source must not contain empty, dot, or parent-directory segments";
  }
  if (path.posix.normalize(source) !== source) {
    return "source must be a normalized workspace-relative path";
  }
  return null;
}

async function validateSourceFiles(target, manifest) {
  const errors = [];
  for (const category of ARTIFACT_CATEGORIES) {
    for (const artifact of manifest.artifacts[category]) {
      const sourceError = validateTraceabilitySourcePath(artifact.source);
      if (sourceError) {
        errors.push(`${artifact.id}.source: ${sourceError}`);
        continue;
      }
      try {
        const info = await workspaceStat(target, artifact.source);
        if (!info.isFile()) errors.push(`${artifact.id}.source: expected a regular file at "${artifact.source}"`);
      } catch (error) {
        if (error.code === "EWORKSPACEBOUNDARY") {
          errors.push(`${artifact.id}.source: path resolves outside the workspace: "${artifact.source}"`);
        } else if (error.code === "ENOENT" || error.code === "ENOTDIR") {
          errors.push(`${artifact.id}.source: file does not exist: "${artifact.source}"`);
        } else {
          errors.push(`${artifact.id}.source: could not inspect "${artifact.source}" (${error.code || error.message})`);
        }
      }
    }
  }
  return errors;
}

/**
 * Load the optional traceability manifest and validate its schema and source
 * paths. This function does not infer relationships or validate their endpoints;
 * those semantic checks belong to the traceability engine.
 */
export async function loadTraceabilityManifest(target) {
  let source;
  try {
    source = await workspaceReadFile(target, TRACEABILITY_MANIFEST_PATH, "utf8");
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") {
      return { status: "missing", manifestPath: TRACEABILITY_MANIFEST_PATH, data: null, errors: [] };
    }
    return {
      status: "invalid",
      manifestPath: TRACEABILITY_MANIFEST_PATH,
      data: null,
      errors: [error.code === "EWORKSPACEBOUNDARY"
        ? `${TRACEABILITY_MANIFEST_PATH}: manifest resolves outside the workspace`
        : `${TRACEABILITY_MANIFEST_PATH}: could not read manifest (${error.code || error.message})`]
    };
  }

  const document = parseDocument(source, { prettyErrors: true });
  if (document.errors.length > 0) {
    return {
      status: "invalid",
      manifestPath: TRACEABILITY_MANIFEST_PATH,
      data: null,
      errors: document.errors.map(formatYamlError)
    };
  }

  const data = document.toJS();
  const schema = await validateTraceabilityManifest(data);
  if (!schema.valid) {
    return {
      status: "invalid",
      manifestPath: TRACEABILITY_MANIFEST_PATH,
      data,
      errors: schema.errors
    };
  }

  const sourceErrors = await validateSourceFiles(target, data);
  return {
    status: sourceErrors.length === 0 ? "valid" : "invalid",
    manifestPath: TRACEABILITY_MANIFEST_PATH,
    data,
    errors: sourceErrors
  };
}
