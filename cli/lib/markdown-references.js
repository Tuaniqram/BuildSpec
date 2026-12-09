import path from "node:path";

export function stripFencedCodeBlocks(markdown) {
  const lines = markdown.split(/\r?\n/);
  let fence = null;
  const kept = [];

  for (const line of lines) {
    const match = line.match(/^\s*(`{3,}|~{3,})/);
    if (match) {
      const marker = match[1][0];
      if (!fence) {
        fence = marker;
        continue;
      }
      if (marker === fence) {
        fence = null;
        continue;
      }
    }
    if (!fence) {
      kept.push(line);
    }
  }

  return kept.join("\n");
}

export function extractReferences(markdown) {
  const text = stripFencedCodeBlocks(markdown);
  const references = new Set();
  const pattern = /\[[^\]]*\]\(\s*([^)\s]+)(?:\s+"[^"]*")?\s*\)|`([^`\n]+)`/g;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    const raw = (match[1] || match[2] || "").trim();
    if (raw) {
      references.add(raw);
    }
  }

  return references;
}

export function resolveReference(raw, fromRelative) {
  const reference = raw.split("#")[0].split("?")[0].trim();
  if (!reference) {
    return null;
  }
  if (/^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(reference) || reference.startsWith("#")) {
    return null;
  }
  if (/[<>*{}|]/.test(reference) || /\s/.test(reference) || reference.endsWith("/")) {
    return null;
  }

  const looksLikePath =
    reference.startsWith(".architect/") ||
    reference === "AGENTS.md" ||
    reference === "CLAUDE.md" ||
    reference.startsWith("./") ||
    reference.startsWith("../");
  if (!looksLikePath) {
    return null;
  }

  const resolved = reference.startsWith(".architect/") || reference === "AGENTS.md" || reference === "CLAUDE.md"
    ? path.posix.normalize(reference)
    : path.posix.normalize(path.posix.join(path.posix.dirname(fromRelative), reference));

  if (resolved.startsWith("..") || !path.posix.extname(resolved)) {
    return null;
  }

  return resolved;
}
