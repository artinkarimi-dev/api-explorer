import type { KeyValueRow } from "../types";

export function rowsToRecord(rows: KeyValueRow[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const row of rows) {
    if (!row.enabled || !row.key.trim()) continue;
    result[row.key] = row.value;
  }
  return result;
}

export function buildUrlWithParams(
  baseUrl: string,
  params: KeyValueRow[]
): string {
  const enabled = params.filter((p) => p.enabled && p.key.trim());
  if (enabled.length === 0) return baseUrl;

  try {
    const url = new URL(baseUrl);
    for (const p of enabled) {
      url.searchParams.append(p.key, p.value);
    }
    return url.toString();
  } catch {
    const qs = enabled
      .map(
        (p) =>
          `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value)}`
      )
      .join("&");
    const joiner = baseUrl.includes("?") ? "&" : "?";
    return `${baseUrl}${joiner}${qs}`;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}
