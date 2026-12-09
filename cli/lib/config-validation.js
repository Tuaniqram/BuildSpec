import { readFile } from "node:fs/promises";
import { workspaceReadFile } from "./workspace-filesystem.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import { parseDocument } from "yaml";

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCHEMA_PATH = path.join(PACKAGE_ROOT, "schemas", "project.schema.json");

export const SUPPORTED_SCHEMA_VERSIONS = [1];
export const DEFAULT_SCHEMA_VERSION = 1;
export const CONFIG_RELATIVE_PATH = path.join(".architect", "project.yaml");

let validatorPromise;

async function getValidator() {
  if (!validatorPromise) {
    validatorPromise = (async () => {
      const schema = JSON.parse(await readFile(SCHEMA_PATH, "utf8"));
      const ajv = new Ajv2020({ allErrors: true, strict: false });
      return ajv.compile(schema);
    })();
  }
  return validatorPromise;
}

function formatYamlError(error, displayPath) {
  const position = error.linePos && error.linePos[0];
  const location = position ? `${displayPath}:${position.line}:${position.col}` : displayPath;
  const message = String(error.message || "invalid YAML").replace(/\s*\n\s*/g, " ").trim();
  return `${location}: ${message}`;
}

export function parseProjectYaml(source, displayPath = CONFIG_RELATIVE_PATH) {
  const document = parseDocument(source, { prettyErrors: true });
  const errors = document.errors.map((error) => formatYamlError(error, displayPath));

  if (errors.length > 0) {
    return { data: undefined, errors };
  }

  const data = document.toJS();
  if (data === null || data === undefined) {
    return {
      data: undefined,
      errors: [`${displayPath}: configuration is empty; expected a YAML mapping`]
    };
  }

  return { data, errors: [] };
}

function formatInstancePath(instancePath) {
  if (!instancePath) {
    return "";
  }
  return instancePath
    .replace(/^\//, "")
    .split("/")
    .map((segment) => segment.replace(/~1/g, "/").replace(/~0/g, "~"))
    .join(".");
}

function formatAjvError(error) {
  const propertyPath = formatInstancePath(error.instancePath);
  const label = propertyPath || "(root)";
  const params = error.params || {};

  switch (error.keyword) {
    case "required":
      return `${propertyPath ? `${propertyPath}.` : ""}${params.missingProperty}: required property is missing`;
    case "enum":
      return `${label}: must be one of ${(params.allowedValues || []).map((value) => JSON.stringify(value)).join(", ")}`;
    case "type":
      return `${label}: must be ${params.type}`;
    case "const":
      return `${label}: must equal ${JSON.stringify(params.allowedValue)}`;
    case "pattern":
      return `${label}: must match pattern ${params.pattern}`;
    case "minLength":
      return `${label}: must be at least ${params.limit} characters`;
    case "additionalProperties":
      return `${propertyPath ? `${propertyPath}.` : ""}${params.additionalProperty}: unknown property`;
    default:
      return `${label}: ${error.message}`;
  }
}

function readSchemaVersion(data) {
  if (data && typeof data === "object" && !Array.isArray(data) && "schema_version" in data) {
    return data.schema_version;
  }
  return undefined;
}

export async function validateConfig(data) {
  const schemaVersion = readSchemaVersion(data);

  if (schemaVersion === undefined) {
    return runSchemaValidation(data);
  }

  if (!Number.isInteger(schemaVersion)) {
    return {
      valid: false,
      errors: [`schema_version: must be an integer (supported: ${SUPPORTED_SCHEMA_VERSIONS.join(", ")})`]
    };
  }

  if (!SUPPORTED_SCHEMA_VERSIONS.includes(schemaVersion)) {
    return {
      valid: false,
      errors: [
        `schema_version: unsupported configuration schema version ${schemaVersion} ` +
          `(supported: ${SUPPORTED_SCHEMA_VERSIONS.join(", ")})`
      ]
    };
  }

  return runSchemaValidation(data);
}

async function runSchemaValidation(data) {
  const validate = await getValidator();
  if (validate(data)) {
    return { valid: true, errors: [] };
  }
  return { valid: false, errors: (validate.errors || []).map(formatAjvError) };
}

export async function validateProjectConfigFile(target) {
  const displayPath = ".architect/project.yaml";
  let source;
  try {
    source = await workspaceReadFile(target, CONFIG_RELATIVE_PATH, "utf8");
  } catch (error) {
    if (error && error.code === "ENOENT") {
      return { status: "missing", errors: [`${displayPath}: configuration file is missing`] };
    }
    throw error;
  }

  const parsed = parseProjectYaml(source, displayPath);
  if (parsed.errors.length > 0) {
    return { status: "invalid", errors: parsed.errors };
  }

  const result = await validateConfig(parsed.data);
  if (!result.valid) {
    return { status: "invalid", errors: result.errors };
  }

  const hasSchemaVersion =
    parsed.data !== null &&
    typeof parsed.data === "object" &&
    !Array.isArray(parsed.data) &&
    "schema_version" in parsed.data;

  return {
    status: "valid",
    errors: [],
    data: parsed.data,
    schemaVersion: hasSchemaVersion ? parsed.data.schema_version : DEFAULT_SCHEMA_VERSION,
    legacy: !hasSchemaVersion
  };
}
