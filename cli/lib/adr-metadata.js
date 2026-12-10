import { stripFencedCodeBlocks } from "./markdown-references.js";

// `- Key: value` list items, and bold keys written as `**Key:** value` or
// `**Key**: value`, with or without a list marker.
const FIELD_PATTERNS = [
  /^\s*(?:[-*+]\s+)?(?:\*\*|__)([A-Za-z][A-Za-z /-]*?)\s*:\s*(?:\*\*|__)\s*(.*)$/,
  /^\s*(?:[-*+]\s+)?(?:\*\*|__)([A-Za-z][A-Za-z /-]*?)(?:\*\*|__)\s*:\s*(.*)$/,
  /^\s*[-*+]\s*([A-Za-z][A-Za-z /-]*?)\s*:\s*(.*)$/
];

/**
 * Read the metadata fields of a decision record. Keys are lower-cased and the
 * first occurrence wins. Fenced examples are not metadata.
 */
export function parseDecisionMetadata(content) {
  const metadata = {};
  for (const line of stripFencedCodeBlocks(content).split("\n")) {
    const match = FIELD_PATTERNS.reduce((found, pattern) => found || line.match(pattern), null);
    if (!match) continue;
    const key = match[1].trim().toLowerCase().replace(/\s+/g, " ");
    if (!(key in metadata)) metadata[key] = match[2].trim();
  }
  return metadata;
}
