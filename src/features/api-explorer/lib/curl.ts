import type { HttpMethod, RequestDraft } from "../types";
import {
  createDefaultBody,
  createDefaultDraft,
  createEmptyKeyValueRow,
} from "../types";

const METHODS: HttpMethod[] = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
];

function unquote(s: string): string {
  if (
    (s.startsWith("'") && s.endsWith("'")) ||
    (s.startsWith('"') && s.endsWith('"'))
  ) {
    return s.slice(1, -1);
  }
  return s;
}

/**
 * Lightweight cURL parser covering common Postman/Insomnia exports.
 */
export function parseCurl(input: string): RequestDraft {
  const draft = createDefaultDraft();
  const cleaned = input
    .replace(/\\\r?\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned.toLowerCase().includes("curl")) {
    throw new Error("Not a cURL command");
  }

  const tokens = tokenize(cleaned);
  let method: HttpMethod | null = null;
  let url = "";
  const headers: { key: string; value: string }[] = [];
  let body: string | null = null;

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === "curl") continue;

    if (t === "-X" || t === "--request") {
      const m = tokens[++i]?.toUpperCase();
      if (m && METHODS.includes(m as HttpMethod)) method = m as HttpMethod;
      continue;
    }
    if (t === "-H" || t === "--header") {
      const raw = unquote(tokens[++i] ?? "");
      const idx = raw.indexOf(":");
      if (idx !== -1) {
        headers.push({
          key: raw.slice(0, idx).trim(),
          value: raw.slice(idx + 1).trim(),
        });
      }
      continue;
    }
    if (t === "-d" || t === "--data" || t === "--data-raw" || t === "--data-binary") {
      body = unquote(tokens[++i] ?? "");
      continue;
    }
    if (t === "-u" || t === "--user") {
      const creds = unquote(tokens[++i] ?? "");
      const [username, ...rest] = creds.split(":");
      draft.auth = {
        type: "basic",
        username: username ?? "",
        password: rest.join(":") ?? "",
      };
      continue;
    }
    if (t === "--url") {
      url = unquote(tokens[++i] ?? "");
      continue;
    }
    if (!t.startsWith("-") && (t.startsWith("http") || t.startsWith("'http") || t.startsWith('"http'))) {
      url = unquote(t);
    }
  }

  if (!url) {
    throw new Error("Could not find URL in cURL command");
  }

  if (!method) {
    method = body ? "POST" : "GET";
  }

  draft.method = method;
  draft.url = url;
  draft.headers =
    headers.length > 0
      ? headers.map((h) => ({
          id: crypto.randomUUID(),
          key: h.key,
          value: h.value,
          enabled: true,
        }))
      : [createEmptyKeyValueRow()];

  if (body !== null) {
    const contentType = headers.find(
      (h) => h.key.toLowerCase() === "content-type"
    )?.value;
    if (contentType?.includes("application/x-www-form-urlencoded")) {
      draft.body = {
        ...createDefaultBody(),
        type: "x-www-form-urlencoded",
        urlEncoded: body.split("&").map((pair) => {
          const [k, ...rest] = pair.split("=");
          return {
            id: crypto.randomUUID(),
            key: decodeURIComponent(k ?? ""),
            value: decodeURIComponent(rest.join("=") ?? ""),
            enabled: true,
          };
        }),
      };
    } else {
      let json = body;
      try {
        json = JSON.stringify(JSON.parse(body), null, 2);
      } catch {
        // keep raw
      }
      draft.body = {
        ...createDefaultBody(),
        type: contentType?.includes("json") || looksLikeJson(body) ? "json" : "raw",
        json: looksLikeJson(body) ? json : createDefaultBody().json,
        raw: body,
      };
      if (draft.body.type === "json") {
        draft.body.json = json;
      }
    }
  }

  return draft;
}

function looksLikeJson(s: string): boolean {
  const t = s.trim();
  return (
    (t.startsWith("{") && t.endsWith("}")) ||
    (t.startsWith("[") && t.endsWith("]"))
  );
}

function tokenize(input: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let quote: "'" | '"' | null = null;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (/\s/.test(ch)) {
      if (current) {
        tokens.push(current);
        current = "";
      }
      continue;
    }
    current += ch;
  }
  if (current) tokens.push(current);
  return tokens;
}

export function exportRequestAsJson(draft: RequestDraft): string {
  return JSON.stringify(draft, null, 2);
}
