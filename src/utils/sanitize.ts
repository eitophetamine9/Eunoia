const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function stripForbiddenKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripForbiddenKeys);
  }
  if (value !== null && typeof value === "object") {
    const clean: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (!FORBIDDEN_KEYS.has(key)) {
        clean[key] = stripForbiddenKeys(entry);
      }
    }
    return clean;
  }
  return value;
}

export function safeParseJsonRecord(raw: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      return stripForbiddenKeys(parsed) as Record<string, unknown>;
    }
    return Object.create(null) as Record<string, unknown>;
  } catch {
    return Object.create(null) as Record<string, unknown>;
  }
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}
