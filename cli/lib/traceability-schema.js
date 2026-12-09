import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCHEMA_PATH = path.join(PACKAGE_ROOT, "schemas", "traceability.schema.json");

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

function formatInstancePath(instancePath) {
  if (!instancePath) return "(root)";
  return instancePath
    .replace(/^\//, "")
    .split("/")
    .map((segment) => segment.replace(/~1/g, "/").replace(/~0/g, "~"))
    .join(".");
}

function formatError(error) {
  const propertyPath = formatInstancePath(error.instancePath);
  const params = error.params || {};
  if (error.keyword === "required") {
    return `${propertyPath === "(root)" ? "" : `${propertyPath}.`}${params.missingProperty}: required property is missing`;
  }
  if (error.keyword === "additionalProperties") {
    return `${propertyPath}.${params.additionalProperty}: unknown property`;
  }
  if (error.keyword === "pattern") {
    return `${propertyPath}: must match ${params.pattern}`;
  }
  if (error.keyword === "enum") {
    return `${propertyPath}: must be one of ${(params.allowedValues || []).join(", ")}`;
  }
  if (error.keyword === "const") {
    return `${propertyPath}: must equal ${JSON.stringify(params.allowedValue)}`;
  }
  return `${propertyPath}: ${error.message}`;
}

export async function validateTraceabilityManifest(data) {
  const validate = await getValidator();
  if (validate(data)) return { valid: true, errors: [] };
  return { valid: false, errors: (validate.errors || []).map(formatError) };
}
