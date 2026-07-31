import type { AuthConfig, Collection, KeyValueRow, RequestBody, RequestDraft, SavedRequest } from "../types";
import { normalizeDraft } from "../types";

export const SHARED_COLLECTION_FORMAT = "api-explorer-shared-collection";
export const SHARED_COLLECTION_VERSION = 1;

export interface SharedCollectionRequest {
  name: string;
  draft: RequestDraft;
  isFavorite: boolean;
}

export interface SharedCollectionBundle {
  format: typeof SHARED_COLLECTION_FORMAT;
  version: typeof SHARED_COLLECTION_VERSION;
  exportedAt: string;
  collection: {
    name: string;
  };
  requests: SharedCollectionRequest[];
  security: {
    sanitized: true;
    removedValues: number;
  };
}

const SENSITIVE_KEYS = /(^|[-_.\s])(authorization|proxy-authorization|cookie|set-cookie|token|access[-_.\s]?token|refresh[-_.\s]?token|api[-_.\s]?key|secret|password|passwd|client[-_.\s]?secret)([-_.\s]|$)/i;

function decodeComponent(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    return value;
  }
}

function sanitizeParameterString(value: string): { value: string; removed: number } {
  let removed = 0;
  const sanitized = value
    .split("&")
    .map((part) => {
      if (!part) return part;
      const separatorIndex = part.indexOf("=");
      const rawKey = separatorIndex >= 0 ? part.slice(0, separatorIndex) : part;
      const rawValue = separatorIndex >= 0 ? part.slice(separatorIndex + 1) : "";
      if (!SENSITIVE_KEYS.test(decodeComponent(rawKey)) || !rawValue) return part;
      removed += 1;
      return `${rawKey}=`;
    })
    .join("&");
  return { value: sanitized, removed };
}

function sanitizeUrl(url: string): { url: string; removed: number } {
  let removed = 0;
  let next = url;
  const authorityMatch = next.match(/^([a-z][a-z\d+.-]*:\/\/)([^/?#]*)(.*)$/i);
  if (authorityMatch) {
    const [, scheme, authority, rest] = authorityMatch;
    const atIndex = authority.lastIndexOf("@");
    if (atIndex >= 0) {
      const userInfo = authority.slice(0, atIndex);
      const host = authority.slice(atIndex + 1);
      const colonIndex = userInfo.indexOf(":");
      if (colonIndex >= 0 && userInfo.slice(colonIndex + 1)) {
        next = `${scheme}${userInfo.slice(0, colonIndex + 1)}@${host}${rest}`;
        removed += 1;
      }
    }
  }
  const hashIndex = next.indexOf("#");
  const beforeHash = hashIndex >= 0 ? next.slice(0, hashIndex) : next;
  const hash = hashIndex >= 0 ? next.slice(hashIndex + 1) : "";
  const queryIndex = beforeHash.indexOf("?");
  const base = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash;
  const query = queryIndex >= 0 ? beforeHash.slice(queryIndex + 1) : "";
  const sanitizedQuery = sanitizeParameterString(query);
  removed += sanitizedQuery.removed;
  let sanitizedHash = hash;
  if (hash) {
    const hashQueryIndex = hash.indexOf("?");
    if (hashQueryIndex >= 0) {
      const hashBase = hash.slice(0, hashQueryIndex);
      const hashQuery = sanitizeParameterString(hash.slice(hashQueryIndex + 1));
      sanitizedHash = `${hashBase}?${hashQuery.value}`;
      removed += hashQuery.removed;
    } else if (hash.includes("=")) {
      const hashParams = sanitizeParameterString(hash);
      sanitizedHash = hashParams.value;
      removed += hashParams.removed;
    }
  }
  return {
    url: `${base}${queryIndex >= 0 ? `?${sanitizedQuery.value}` : ""}${hashIndex >= 0 ? `#${sanitizedHash}` : ""}`,
    removed,
  };
}

function sanitizeRows(rows: KeyValueRow[]): { rows: KeyValueRow[]; removed: number } {
  let removed = 0;
  return {
    rows: rows.map((row) => {
      if (!row.value || !SENSITIVE_KEYS.test(row.key)) return { ...row };
      removed += 1;
      return { ...row, value: "" };
    }),
    removed,
  };
}

function sanitizeAuth(auth: AuthConfig): { auth: AuthConfig; removed: number } {
  if (auth.type === "bearer") {
    return { auth: { ...auth, token: "" }, removed: auth.token ? 1 : 0 };
  }
  if (auth.type === "basic") {
    return { auth: { ...auth, password: "" }, removed: auth.password ? 1 : 0 };
  }
  if (auth.type === "apiKey") {
    return { auth: { ...auth, value: "" }, removed: auth.value ? 1 : 0 };
  }
  if (auth.type === "oauth2") {
    let removed = 0;
    if (auth.clientSecret) removed += 1;
    if (auth.accessToken) removed += 1;
    return {
      auth: { ...auth, clientSecret: "", accessToken: "" },
      removed,
    };
  }
  return { auth: { type: "none" }, removed: 0 };
}

function sanitizeJsonValue(value: unknown): { value: unknown; removed: number } {
  if (Array.isArray(value)) {
    let removed = 0;
    const next = value.map((item) => {
      const result = sanitizeJsonValue(item);
      removed += result.removed;
      return result.value;
    });
    return { value: next, removed };
  }
  if (value && typeof value === "object") {
    let removed = 0;
    const next: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (SENSITIVE_KEYS.test(key) && item !== "" && item !== null) {
        next[key] = "";
        removed += 1;
      } else {
        const result = sanitizeJsonValue(item);
        next[key] = result.value;
        removed += result.removed;
      }
    }
    return { value: next, removed };
  }
  return { value, removed: 0 };
}

function sanitizeBody(body: RequestBody): { body: RequestBody; removed: number } {
  const formData = sanitizeRows(body.formData.map((row) => ({ ...row })));
  const urlEncoded = sanitizeRows(body.urlEncoded);
  let json = body.json;
  let jsonRemoved = 0;
  if (body.json.trim()) {
    try {
      const parsed = JSON.parse(body.json) as unknown;
      const sanitized = sanitizeJsonValue(parsed);
      json = JSON.stringify(sanitized.value, null, 2);
      jsonRemoved = sanitized.removed;
    } catch {
      json = body.json;
    }
  }
  return {
    body: {
      ...body,
      json,
      formData: formData.rows.map((row, index) => ({
        ...body.formData[index],
        value: row.value,
      })),
      urlEncoded: urlEncoded.rows,
    },
    removed: formData.removed + urlEncoded.removed + jsonRemoved,
  };
}

export function sanitizeDraftForSharing(draft: RequestDraft): { draft: RequestDraft; removed: number } {
  const normalized = normalizeDraft(draft);
  const url = sanitizeUrl(normalized.url);
  const params = sanitizeRows(normalized.params);
  const headers = sanitizeRows(normalized.headers);
  const cookies = {
    rows: normalized.cookies.map((row) => ({ ...row, value: "" })),
    removed: normalized.cookies.filter((row) => Boolean(row.value)).length,
  };
  const auth = sanitizeAuth(normalized.auth);
  const body = sanitizeBody(normalized.body);
  return {
    draft: {
      ...normalized,
      url: url.url,
      params: params.rows,
      headers: headers.rows,
      cookies: cookies.rows,
      auth: auth.auth,
      body: body.body,
    },
    removed: url.removed + params.removed + headers.removed + cookies.removed + auth.removed + body.removed,
  };
}

export function createSharedCollectionBundle(collection: Collection, savedRequests: SavedRequest[]): SharedCollectionBundle {
  let removedValues = 0;
  const requests = savedRequests
    .filter((request) => request.collectionId === collection.id)
    .map((request) => {
      const sanitized = sanitizeDraftForSharing(request.draft);
      removedValues += sanitized.removed;
      return {
        name: request.name,
        draft: sanitized.draft,
        isFavorite: Boolean(request.isFavorite),
      };
    });
  return {
    format: SHARED_COLLECTION_FORMAT,
    version: SHARED_COLLECTION_VERSION,
    exportedAt: new Date().toISOString(),
    collection: { name: collection.name },
    requests,
    security: { sanitized: true, removedValues },
  };
}

export function parseSharedCollectionBundle(text: string): { collection: Collection; requests: SavedRequest[]; removedValues: number } {
  const parsed = JSON.parse(text) as Partial<SharedCollectionBundle>;
  if (parsed.format !== SHARED_COLLECTION_FORMAT) throw new Error("Unsupported shared collection format");
  if (parsed.version !== SHARED_COLLECTION_VERSION) throw new Error(`Unsupported shared collection version: ${String(parsed.version)}`);
  if (!parsed.collection?.name?.trim() || !Array.isArray(parsed.requests)) throw new Error("Invalid shared collection payload");
  const collectionId = crypto.randomUUID();
  const requests = parsed.requests.map((request, index) => {
    if (!request || typeof request.name !== "string" || !request.name.trim() || !request.draft) {
      throw new Error(`Invalid request at position ${index + 1}`);
    }
    return {
      id: crypto.randomUUID(),
      name: request.name.trim(),
      collectionId,
      draft: normalizeDraft(request.draft),
      updatedAt: Date.now(),
      isFavorite: Boolean(request.isFavorite),
      lastUsedAt: undefined,
    };
  });
  return {
    collection: { id: collectionId, name: parsed.collection.name.trim(), order: Date.now() },
    requests,
    removedValues: Number(parsed.security?.removedValues ?? 0),
  };
}
