export function tryParseJson(value: string): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(value) };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Invalid JSON",
    };
  }
}

export function prettyPrintJson(value: string): string {
  const parsed = tryParseJson(value);
  if (!parsed.ok) throw new Error(parsed.error);
  return JSON.stringify(parsed.value, null, 2);
}

export function minifyJson(value: string): string {
  const parsed = tryParseJson(value);
  if (!parsed.ok) throw new Error(parsed.error);
  return JSON.stringify(parsed.value);
}

export function detectBodyKind(
  body: string,
  contentType: string
): "json" | "html" | "xml" | "text" | "empty" {
  if (!body.trim()) return "empty";
  const ct = contentType.toLowerCase();
  if (ct.includes("json")) {
    const parsed = tryParseJson(body);
    return parsed.ok ? "json" : "text";
  }
  if (ct.includes("html")) return "html";
  if (ct.includes("xml")) return "xml";
  const trimmed = body.trim();
  if (
    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  ) {
    const parsed = tryParseJson(body);
    if (parsed.ok) return "json";
  }
  if (trimmed.startsWith("<!DOCTYPE") || trimmed.startsWith("<html")) return "html";
  if (trimmed.startsWith("<?xml") || /^<[a-zA-Z]/.test(trimmed)) return "xml";
  return "text";
}

export function downloadTextFile(filename: string, content: string, mime = "text/plain") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
