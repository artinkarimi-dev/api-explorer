import type {
  AuthConfig,
  Collection,
  FormDataRow,
  HttpMethod,
  KeyValueRow,
  RequestBody,
  RequestDraft,
  SavedRequest,
} from "../types";

export const SHARED_COLLECTION_FORMAT = "api-explorer-shared-collection";
export const SHARED_COLLECTION_VERSION = 1;
export const MAX_SHARED_COLLECTION_BYTES = 5 * 1024 * 1024;

const MAX_NAME_LENGTH = 200;
const MAX_REQUESTS = 1000;
const MAX_ROWS = 2000;
const HTTP_METHODS = new Set<HttpMethod>([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
]);
const BODY_TYPES = new Set<RequestBody["type"]>([
  "none",
  "json",
  "form-data",
  "x-www-form-urlencoded",
  "raw",
]);
const SENSITIVE_KEYS = /(^|[-_.\s])(authorization|proxy-authorization|cookie|set-cookie|token|access[-_.\s]?token|refresh[-_.\s]?token|id[-_.\s]?token|api[-_.\s]?key|secret|password|passwd|client[-_.\s]?secret|private[-_.\s]?key|session|session[-_.\s]?id)([-_.\s]|$)/i;
const TEMPLATE_PATTERN = /{{\s*[^{}]+\s*}}/g;
const SAFE_TEMPLATE_SCHEME = /^(bearer|basic|token|apikey|api-key|digest)$/i;
const SAFE_TEMPLATE_PUNCTUATION = /^[\s=,:;._\-()[\]{}'"/]*$/;

type UnknownRecord = Record<string, unknown>;

export interface SharedCollectionRequest {
  name: string;
  draft: RequestDraft;
  isFavorite: boolean;
}

export interface SharedCollectionBundle {
  format: typeof SHARED_COLLECTION_FORMAT;
  version: typeof SHARED_COLLECTION_VERSION;
  exportedAt: string;
  collection: { name: string };
  requests: SharedCollectionRequest[];
  security: { sanitized: true; removedValues: number };
}

function isRecord(value: unknown): value is UnknownRecord {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

function readString(value: unknown, label: string, max = MAX_SHARED_COLLECTION_BYTES): string {
  if (typeof value !== "string") throw new Error(`${label} must be a string`);
  if (value.length > max) throw new Error(`${label} is too long`);
  return value;
}

function readBoolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${label} must be a boolean`);
  return value;
}

function decode(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    return value;
  }
}

function isSafeTemplateValue(value: string): boolean {
  if (!value.match(TEMPLATE_PATTERN)) return false;
  const remainder = value.replace(TEMPLATE_PATTERN, "");
  const compact = remainder.trim();
  return (
    compact === "" ||
    SAFE_TEMPLATE_SCHEME.test(compact) ||
    SAFE_TEMPLATE_PUNCTUATION.test(remainder)
  );
}

function sanitizeValue(value: string): { value: string; removed: number } {
  if (!value || isSafeTemplateValue(value)) return { value, removed: 0 };
  return { value: "", removed: 1 };
}

function sanitizeParameters(value: string): { value: string; removed: number } {
  let removed = 0;
  const next = value
    .split("&")
    .map((part) => {
      const separator = part.indexOf("=");
      const key = separator >= 0 ? part.slice(0, separator) : part;
      const rawValue = separator >= 0 ? part.slice(separator + 1) : "";
      if (!rawValue || !SENSITIVE_KEYS.test(decode(key))) return part;
      const sanitized = sanitizeValue(decode(rawValue));
      removed += sanitized.removed;
      return sanitized.removed ? `${key}=` : part;
    })
    .join("&");
  return { value: next, removed };
}

function sanitizeUrl(value: string): { value: string; removed: number } {
  let next = value;
  let removed = 0;
  const authority = next.match(/^([a-z][a-z\d+.-]*:\/\/)([^/?#]*)(.*)$/i);
  if (authority) {
    const [, scheme, hostPart, rest] = authority;
    const at = hostPart.lastIndexOf("@");
    const colon = at >= 0 ? hostPart.slice(0, at).indexOf(":") : -1;
    if (at >= 0 && colon >= 0) {
      const username = hostPart.slice(0, colon);
      const password = hostPart.slice(colon + 1, at);
      const sanitized = sanitizeValue(decode(password));
      removed += sanitized.removed;
      next = `${scheme}${username}:${sanitized.removed ? "" : password}@${hostPart.slice(at + 1)}${rest}`;
    }
  }
  const hashIndex = next.indexOf("#");
  const beforeHash = hashIndex >= 0 ? next.slice(0, hashIndex) : next;
  const hash = hashIndex >= 0 ? next.slice(hashIndex + 1) : "";
  const queryIndex = beforeHash.indexOf("?");
  const base = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash;
  const query = sanitizeParameters(
    queryIndex >= 0 ? beforeHash.slice(queryIndex + 1) : ""
  );
  removed += query.removed;
  let nextHash = hash;
  if (hash.includes("?")) {
    const index = hash.indexOf("?");
    const params = sanitizeParameters(hash.slice(index + 1));
    nextHash = `${hash.slice(0, index)}?${params.value}`;
    removed += params.removed;
  } else if (hash.includes("=")) {
    const params = sanitizeParameters(hash);
    nextHash = params.value;
    removed += params.removed;
  }
  return {
    value: `${base}${queryIndex >= 0 ? `?${query.value}` : ""}${hashIndex >= 0 ? `#${nextHash}` : ""}`,
    removed,
  };
}

function sanitizeRows(
  rows: KeyValueRow[],
  allSensitive = false
): { rows: KeyValueRow[]; removed: number } {
  let removed = 0;
  return {
    rows: rows.map((row) => {
      if (!row.value || (!allSensitive && !SENSITIVE_KEYS.test(row.key))) {
        return { ...row };
      }
      const sanitized = sanitizeValue(row.value);
      removed += sanitized.removed;
      return { ...row, value: sanitized.value };
    }),
    removed,
  };
}

function sanitizeFormData(rows: FormDataRow[]): {
  rows: FormDataRow[];
  removed: number;
} {
  let removed = 0;
  return {
    rows: rows.map((row) => {
      if (!row.value || !SENSITIVE_KEYS.test(row.key)) return { ...row };
      const sanitized = sanitizeValue(row.value);
      removed += sanitized.removed;
      return {
        ...row,
        value: sanitized.value,
        fileName: sanitized.removed ? undefined : row.fileName,
      };
    }),
    removed,
  };
}

function sanitizeAuth(auth: AuthConfig): { auth: AuthConfig; removed: number } {
  if (auth.type === "bearer") {
    const token = sanitizeValue(auth.token);
    return { auth: { ...auth, token: token.value }, removed: token.removed };
  }
  if (auth.type === "basic") {
    const password = sanitizeValue(auth.password);
    return { auth: { ...auth, password: password.value }, removed: password.removed };
  }
  if (auth.type === "apiKey") {
    const apiKey = sanitizeValue(auth.value);
    return { auth: { ...auth, value: apiKey.value }, removed: apiKey.removed };
  }
  if (auth.type === "oauth2") {
    const clientSecret = sanitizeValue(auth.clientSecret);
    const accessToken = sanitizeValue(auth.accessToken);
    return {
      auth: {
        ...auth,
        clientSecret: clientSecret.value,
        accessToken: accessToken.value,
      },
      removed: clientSecret.removed + accessToken.removed,
    };
  }
  return { auth: { type: "none" }, removed: 0 };
}

function sanitizeJson(value: unknown): { value: unknown; removed: number } {
  if (Array.isArray(value)) {
    let removed = 0;
    const next = value.map((item) => {
      const sanitized = sanitizeJson(item);
      removed += sanitized.removed;
      return sanitized.value;
    });
    return { value: next, removed };
  }
  if (!isRecord(value)) return { value, removed: 0 };
  let removed = 0;
  const next: UnknownRecord = {};
  for (const [key, item] of Object.entries(value)) {
    if (SENSITIVE_KEYS.test(key) && item !== "" && item !== null) {
      const sanitized = typeof item === "string" ? sanitizeValue(item) : { value: "", removed: 1 };
      next[key] = sanitized.value;
      removed += sanitized.removed;
    } else {
      const sanitized = sanitizeJson(item);
      next[key] = sanitized.value;
      removed += sanitized.removed;
    }
  }
  return { value: next, removed };
}

function sanitizeRaw(value: string): { value: string; removed: number } {
  if (!value.trim()) return { value, removed: 0 };
  try {
    const sanitized = sanitizeJson(JSON.parse(value) as unknown);
    return {
      value: sanitized.removed ? JSON.stringify(sanitized.value, null, 2) : value,
      removed: sanitized.removed,
    };
  } catch {
    if (!/[\r\n<>]/.test(value) && value.includes("=")) {
      return sanitizeParameters(value);
    }
    let removed = 0;
    let next = value.replace(
      /<([A-Za-z_][\w:.-]*)\b([^>]*)>([^<>]*)<\/\1\s*>/g,
      (match, tag: string, attributes: string, content: string) => {
        if (!SENSITIVE_KEYS.test(tag)) return match;
        const sanitized = sanitizeValue(content.trim());
        removed += sanitized.removed;
        return sanitized.removed ? `<${tag}${attributes}></${tag}>` : match;
      }
    );
    next = next.replace(
      /^(\s*["']?)([A-Za-z0-9_. -]+)(["']?\s*[:=]\s*)(.*?)(\s*[,;]?\s*)$/gm,
      (match, prefix: string, key: string, separator: string, raw: string, suffix: string) => {
        if (!SENSITIVE_KEYS.test(key.trim())) return match;
        const trimmed = raw.trim();
        const quote = trimmed[0];
        const quoted = (quote === '"' || quote === "'") && trimmed.endsWith(quote);
        const sanitized = sanitizeValue(quoted ? trimmed.slice(1, -1) : trimmed);
        removed += sanitized.removed;
        if (!sanitized.removed) return match;
        return `${prefix}${key}${separator}${quoted ? `${quote}${quote}` : ""}${suffix}`;
      }
    );
    return { value: next, removed };
  }
}

function sanitizeBody(body: RequestBody): { body: RequestBody; removed: number } {
  const formData = sanitizeFormData(body.formData);
  const urlEncoded = sanitizeRows(body.urlEncoded);
  const raw = sanitizeRaw(body.raw);
  let json = body.json;
  let jsonRemoved = 0;
  if (json.trim()) {
    try {
      const sanitized = sanitizeJson(JSON.parse(json) as unknown);
      json = sanitized.removed ? JSON.stringify(sanitized.value, null, 2) : json;
      jsonRemoved = sanitized.removed;
    } catch {
      const sanitized = sanitizeRaw(json);
      json = sanitized.value;
      jsonRemoved = sanitized.removed;
    }
  }
  return {
    body: {
      ...body,
      json,
      raw: raw.value,
      formData: formData.rows,
      urlEncoded: urlEncoded.rows,
    },
    removed: formData.removed + urlEncoded.removed + raw.removed + jsonRemoved,
  };
}

export function sanitizeDraftForSharing(draft: RequestDraft): {
  draft: RequestDraft;
  removed: number;
} {
  const url = sanitizeUrl(draft.url);
  const params = sanitizeRows(draft.params);
  const headers = sanitizeRows(draft.headers);
  const cookies = sanitizeRows(draft.cookies, true);
  const auth = sanitizeAuth(draft.auth);
  const body = sanitizeBody(draft.body);
  return {
    draft: {
      method: draft.method,
      url: url.value,
      params: params.rows,
      headers: headers.rows,
      cookies: cookies.rows,
      auth: auth.auth,
      body: body.body,
    },
    removed:
      url.removed +
      params.removed +
      headers.removed +
      cookies.removed +
      auth.removed +
      body.removed,
  };
}

export function createSharedCollectionBundle(
  collection: Collection,
  savedRequests: SavedRequest[]
): SharedCollectionBundle {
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

export function createSharedCollectionFilename(name: string): string {
  const safe = name
    .normalize("NFKC")
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[.\s-]+|[.\s-]+$/g, "")
    .slice(0, 80);
  return `${safe || "collection"}.api-explorer.json`;
}

function parseRows(value: unknown, label: string): KeyValueRow[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`);
  if (value.length > MAX_ROWS) throw new Error(`${label} has too many rows`);
  return value.map((item, index) => {
    if (!isRecord(item)) throw new Error(`${label}[${index}] must be an object`);
    const description = item.description;
    if (description !== undefined && typeof description !== "string") {
      throw new Error(`${label}[${index}].description must be a string`);
    }
    return {
      id: crypto.randomUUID(),
      key: readString(item.key, `${label}[${index}].key`),
      value: readString(item.value, `${label}[${index}].value`),
      enabled: readBoolean(item.enabled, `${label}[${index}].enabled`),
      description,
    };
  });
}

function parseFormData(value: unknown, label: string): FormDataRow[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`);
  if (value.length > MAX_ROWS) throw new Error(`${label} has too many rows`);
  return value.map((item, index) => {
    if (!isRecord(item)) throw new Error(`${label}[${index}] must be an object`);
    if (item.type !== "text" && item.type !== "file") {
      throw new Error(`${label}[${index}].type is invalid`);
    }
    const fileName = item.fileName;
    if (fileName !== undefined && typeof fileName !== "string") {
      throw new Error(`${label}[${index}].fileName must be a string`);
    }
    return {
      id: crypto.randomUUID(),
      key: readString(item.key, `${label}[${index}].key`),
      value: readString(item.value, `${label}[${index}].value`),
      enabled: readBoolean(item.enabled, `${label}[${index}].enabled`),
      type: item.type,
      fileName,
    };
  });
}

function parseAuth(value: unknown, label: string): AuthConfig {
  if (!isRecord(value)) throw new Error(`${label} must be an object`);
  if (value.type === "none") return { type: "none" };
  if (value.type === "bearer") {
    return { type: "bearer", token: readString(value.token, `${label}.token`) };
  }
  if (value.type === "basic") {
    return {
      type: "basic",
      username: readString(value.username, `${label}.username`),
      password: readString(value.password, `${label}.password`),
    };
  }
  if (value.type === "apiKey") {
    if (value.location !== "header" && value.location !== "query") {
      throw new Error(`${label}.location is invalid`);
    }
    return {
      type: "apiKey",
      key: readString(value.key, `${label}.key`),
      value: readString(value.value, `${label}.value`),
      location: value.location,
    };
  }
  if (value.type === "oauth2") {
    return {
      type: "oauth2",
      clientId: readString(value.clientId, `${label}.clientId`),
      clientSecret: readString(value.clientSecret, `${label}.clientSecret`),
      authorizationUrl: readString(value.authorizationUrl, `${label}.authorizationUrl`),
      tokenUrl: readString(value.tokenUrl, `${label}.tokenUrl`),
      scope: readString(value.scope, `${label}.scope`),
      accessToken: readString(value.accessToken, `${label}.accessToken`),
    };
  }
  throw new Error(`${label}.type is invalid`);
}

function parseDraft(value: unknown, label: string): RequestDraft {
  if (!isRecord(value)) throw new Error(`${label} must be an object`);
  if (!HTTP_METHODS.has(value.method as HttpMethod)) {
    throw new Error(`${label}.method is invalid`);
  }
  if (!isRecord(value.body) || !BODY_TYPES.has(value.body.type as RequestBody["type"])) {
    throw new Error(`${label}.body is invalid`);
  }
  return {
    method: value.method as HttpMethod,
    url: readString(value.url, `${label}.url`),
    params: parseRows(value.params, `${label}.params`),
    headers: parseRows(value.headers, `${label}.headers`),
    cookies: parseRows(value.cookies, `${label}.cookies`),
    auth: parseAuth(value.auth, `${label}.auth`),
    body: {
      type: value.body.type as RequestBody["type"],
      json: readString(value.body.json, `${label}.body.json`),
      raw: readString(value.body.raw, `${label}.body.raw`),
      formData: parseFormData(value.body.formData, `${label}.body.formData`),
      urlEncoded: parseRows(value.body.urlEncoded, `${label}.body.urlEncoded`),
    },
  };
}

export function isSharedCollectionPayload(value: unknown): boolean {
  return isRecord(value) && value.format === SHARED_COLLECTION_FORMAT;
}

export function parseSharedCollectionBundle(text: string): {
  collection: Collection;
  requests: SavedRequest[];
  removedValues: number;
} {
  if (byteLength(text) > MAX_SHARED_COLLECTION_BYTES) {
    throw new Error("Shared collection file exceeds the 5 MB limit");
  }
  const parsed = JSON.parse(text) as unknown;
  if (!isRecord(parsed) || parsed.format !== SHARED_COLLECTION_FORMAT) {
    throw new Error("Unsupported shared collection format");
  }
  if (parsed.version !== SHARED_COLLECTION_VERSION) {
    throw new Error(`Unsupported shared collection version: ${String(parsed.version)}`);
  }
  const exportedAt = readString(parsed.exportedAt, "exportedAt", 100);
  if (Number.isNaN(Date.parse(exportedAt))) throw new Error("exportedAt is invalid");
  if (!isRecord(parsed.collection)) throw new Error("collection must be an object");
  const name = readString(parsed.collection.name, "collection.name", MAX_NAME_LENGTH).trim();
  if (!name) throw new Error("collection.name is required");
  if (!Array.isArray(parsed.requests)) throw new Error("requests must be an array");
  if (parsed.requests.length > MAX_REQUESTS) {
    throw new Error("Shared collection has too many requests");
  }
  if (!isRecord(parsed.security) || parsed.security.sanitized !== true) {
    throw new Error("Shared collection security metadata is invalid");
  }
  const removedValues = parsed.security.removedValues;
  if (typeof removedValues !== "number" || !Number.isInteger(removedValues) || removedValues < 0) {
    throw new Error("security.removedValues is invalid");
  }
  const collectionId = crypto.randomUUID();
  const now = Date.now();
  const requests = parsed.requests.map((request, index) => {
    if (!isRecord(request)) throw new Error(`requests[${index}] must be an object`);
    const requestName = readString(request.name, `requests[${index}].name`, MAX_NAME_LENGTH).trim();
    if (!requestName) throw new Error(`requests[${index}].name is required`);
    return {
      id: crypto.randomUUID(),
      name: requestName,
      collectionId,
      draft: parseDraft(request.draft, `requests[${index}].draft`),
      updatedAt: now + index,
      isFavorite: readBoolean(request.isFavorite, `requests[${index}].isFavorite`),
      lastUsedAt: undefined,
    };
  });
  return {
    collection: { id: collectionId, name, order: now },
    requests,
    removedValues,
  };
}
