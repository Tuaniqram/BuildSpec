import path from "node:path";
import { parseDecisionMetadata } from "./handoff-generator.js";
import { stripFencedCodeBlocks } from "./markdown-references.js";
import { SEVERITY } from "./severity.js";
import { workspaceReadFile } from "./workspace-filesystem.js";

const REQUIREMENT_DOCUMENTS = [".architect/requirements/PRD.md", ".architect/requirements/USER_STORIES.md"];
const MARKDOWN_EXTENSIONS = new Set([".md", ".markdown"]);
const INACTIVE_STATUSES = ["rejected", "superseded", "deprecated"];

// A requirement is declared where its ID opens a heading, list item, table row
// or bold line. IDs mentioned inside prose are references, not declarations.
const DECLARATION = /^[ \t]*(?:(?:#{1,6}|[-*+]|\d+[.)])[ \t]+(?:\[[ xX]\][ \t]+)?(?:\*\*|__|`)?|\|[ \t]*(?:\*\*|__|`)?|\*\*|__)(REQ-\d{3,})\b/gm;

export function declaredRequirementIds(markdown) {
  const text = stripFencedCodeBlocks(markdown.replace(/<!--[\s\S]*?-->/g, ""));
  return new Set([...text.matchAll(DECLARATION)].map((match) => match[1]));
}

function warning(code, target, problem, fix) {
  return { severity: SEVERITY.WARNING, code, target, problem, fix };
}

/**
 * Compare a valid manifest with the documents it describes. These checks need
 * file contents, so they live outside the pure traceability engine. All
 * findings are warnings; `undeclared` ones also count against `--strict`.
 */
export async function checkTraceContent(target, manifest) {
  const cache = new Map();
  const read = async (source) => {
    if (!cache.has(source)) {
      cache.set(source, await workspaceReadFile(target, source, "utf8").catch(() => null));
    }
    return cache.get(source);
  };

  const artifacts = Object.values(manifest.artifacts).flat();
  const declared = new Set(manifest.artifacts.requirements.map((item) => item.id));

  const undeclared = [];
  const documents = new Set([
    ...REQUIREMENT_DOCUMENTS,
    ...manifest.artifacts.requirements
      .map((item) => item.source)
      .filter((source) => MARKDOWN_EXTENSIONS.has(path.posix.extname(source).toLowerCase()))
  ]);
  const reported = new Set();
  for (const document of documents) {
    const content = await read(document);
    if (content === null) continue;
    for (const id of declaredRequirementIds(content)) {
      if (declared.has(id) || reported.has(id)) continue;
      reported.add(id);
      undeclared.push(warning(
        "TRACE_UNDECLARED_REQUIREMENT",
        id,
        `"${document}" declares ${id}, but the manifest does not. Coverage does not include it.`,
        "Add it to artifacts.requirements with its relationships, or remove it from the document."
      ));
    }
  }

  const advisories = [];
  for (const { id, source } of artifacts) {
    if ((await read(source))?.trim() === "") {
      advisories.push(warning(
        "TRACE_EMPTY_SOURCE",
        id,
        `Source "${source}" is empty.`,
        "Restore the content or point the artifact at the right file."
      ));
    }
  }

  const decisions = new Map(manifest.artifacts.decisions.map((item) => [item.id, item]));
  for (const { from, to, type } of manifest.relationships) {
    if (type !== "governed_by" || !decisions.has(to)) continue;
    const content = await read(decisions.get(to).source);
    if (content === null) continue;
    const metadata = parseDecisionMetadata(content);
    const declaredStatus = (metadata.status || "").toLowerCase();
    const status = INACTIVE_STATUSES.find((value) => declaredStatus.startsWith(value))
      || (metadata["superseded by"] ? "superseded" : null);
    if (status) {
      advisories.push(warning(
        "TRACE_INACTIVE_DECISION",
        `${from} -> ${to}`,
        `${from} is governed by ${to}, which is ${status}.`,
        "Point governed_by at the decision now in force, or review the decision record."
      ));
    }
  }

  return { undeclared, advisories };
}
