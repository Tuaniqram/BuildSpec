import path from "node:path";
import { stripFencedCodeBlocks } from "./markdown-references.js";
import { SEVERITY } from "./severity.js";
import { workspaceReadFile } from "./workspace-filesystem.js";

const MARKDOWN_EXTENSIONS = new Set([".md", ".markdown"]);

function plainText(heading) {
  return heading
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/[`*]/g, "")
    .replace(/(^|\s)_+([^_]+)_+(?=\s|$)/g, "$1$2")
    .trim();
}

function slugify(text) {
  return text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc}\s-]/gu, "").replace(/\s/g, "-");
}

/**
 * Collect every name an anchor may use in a Markdown document: heading text,
 * GitHub-style heading slugs, `{#custom}` IDs and explicit HTML anchors.
 * Names are lower-cased. Fenced code blocks are ignored.
 */
export function collectAnchorTargets(markdown) {
  const text = stripFencedCodeBlocks(markdown.replace(/^﻿?---\r?\n[\s\S]*?\r?\n---(?=\r?\n|$)/, ""));
  const targets = new Set();
  const slugCounts = new Map();

  const addHeading = (raw) => {
    const custom = raw.match(/\s*\{#([^}\s]+)\}\s*$/);
    if (custom) targets.add(custom[1].toLowerCase());
    const heading = plainText(custom ? raw.slice(0, custom.index) : raw);
    if (!heading) return;
    targets.add(heading.toLowerCase());
    const slug = slugify(heading);
    const seen = slugCounts.get(slug) || 0;
    slugCounts.set(slug, seen + 1);
    targets.add(seen === 0 ? slug : `${slug}-${seen}`);
  };

  const lines = text.split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const atx = lines[index].match(/^ {0,3}#{1,6}[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/);
    if (atx) {
      addHeading(atx[1]);
    } else if (
      /^ {0,3}(?:=+|-+)[ \t]*$/.test(lines[index]) &&
      index > 0 &&
      lines[index - 1].trim() &&
      !/^\s*(?:[#>|]|[-*+]\s|\d+[.)]\s)/.test(lines[index - 1])
    ) {
      addHeading(lines[index - 1].trim());
    }
  }

  for (const match of text.matchAll(/<[a-z][^>]*?\s(?:id|name)\s*=\s*["']([^"']+)["']/gi)) {
    targets.add(match[1].toLowerCase());
  }

  return targets;
}

/**
 * Warn about declared anchors that do not exist in their Markdown source.
 * Anchors on other file types describe a source location and are not checked.
 * Call this only with a manifest whose source paths have already been validated.
 */
export async function validateAnchors(target, manifest) {
  const diagnostics = [];
  const cache = new Map();

  for (const artifacts of Object.values(manifest.artifacts)) {
    for (const { id, source, anchor } of artifacts) {
      if (!anchor || !MARKDOWN_EXTENSIONS.has(path.posix.extname(source).toLowerCase())) continue;

      if (!cache.has(source)) {
        cache.set(source, await workspaceReadFile(target, source, "utf8").then(collectAnchorTargets, () => null));
      }
      const targets = cache.get(source);
      const wanted = anchor.trim().replace(/^#+\s*/, "").toLowerCase();
      if (targets?.has(wanted)) continue;

      diagnostics.push({
        severity: SEVERITY.WARNING,
        code: "TRACE_UNKNOWN_ANCHOR",
        target: id,
        problem: targets
          ? `Anchor "${anchor}" was not found in "${source}".`
          : `Anchor "${anchor}" could not be checked because "${source}" is unreadable.`,
        fix: "Use the text or slug of an existing heading, or remove the anchor."
      });
    }
  }

  return diagnostics;
}
