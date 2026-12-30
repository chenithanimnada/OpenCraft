export type TagIgnoreSettings = {
  ignoreHex: boolean;
  ignoreNumbers: boolean;
  ignoreList: string[];
};

const TAG_PATTERN = /(^|[^\w#])#([A-Za-z0-9_][A-Za-z0-9_/-]*)/g;

export function extractTags(text: string, settings: TagIgnoreSettings): string[] {
  const found = new Set<string>();
  const ignored = settings.ignoreList.map((value) => value.trim().toLowerCase()).filter(Boolean);
  for (const match of text.matchAll(TAG_PATTERN)) {
    const tag = match[2].replace(/^\/+|\/+$/g, "").toLowerCase();
    if (!tag || tag.split("/").some((part) => !part)) continue;
    if (settings.ignoreHex && /^(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(tag)) continue;
    if (settings.ignoreNumbers && /^\d+$/.test(tag)) continue;
    if (ignored.some((rule) => rule.endsWith("*") ? tag.startsWith(rule.slice(0, -1)) : tag === rule)) continue;
    found.add(tag);
  }
  return [...found].sort((a, b) => a.localeCompare(b));
}

export function rewriteTagOccurrences(text: string, source: string, replacement: string | null): string {
  const normalizedSource = source.trim().replace(/^#/, "").toLowerCase();
  if (!normalizedSource) return text;
  const isParentTag = !normalizedSource.includes("/");
  return text.replace(TAG_PATTERN, (full, prefix: string, rawName: string) => {
    const name = rawName.toLowerCase();
    if (name !== normalizedSource && !(isParentTag && name.startsWith(normalizedSource + "/"))) return full;
    if (replacement === null) return prefix;
    const suffix = rawName.slice(normalizedSource.length);
    return prefix + "#" + replacement.trim().replace(/^#/, "").toLowerCase() + suffix;
  });
}

export function matchesTag(tag: string, selected: string | null): boolean {
  if (!selected) return true;
  const normalized = selected.trim().replace(/^#/, "").toLowerCase();
  return normalized.includes("/") ? tag === normalized : tag === normalized || tag.startsWith(normalized + "/");
}
