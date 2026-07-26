export type HttpMethod =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE"
  | "HEAD"
  | "OPTIONS";

export type BodyType =
  | "none"
  | "json"
  | "form-data"
  | "x-www-form-urlencoded"
  | "raw";

export type AuthType = "none" | "bearer" | "basic" | "apiKey" | "oauth2";

export type ApiKeyLocation = "header" | "query";

export type FormDataValueType = "text" | "file";

export interface KeyValueRow {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
  description?: string;
}

export interface FormDataRow {
  id: string;
  key: string;
  value: string;
  type: FormDataValueType;
  enabled: boolean;
  fileName?: string;
}

export interface AuthNone {
  type: "none";
}

export interface AuthBearer {
  type: "bearer";
  token: string;
}

export interface AuthBasic {
  type: "basic";
  username: string;
  password: string;
}

export interface AuthApiKey {
  type: "apiKey";
  key: string;
  value: string;
  location: ApiKeyLocation;
}

export interface AuthOAuth2 {
  type: "oauth2";
  clientId: string;
  clientSecret: string;
  authorizationUrl: string;
  tokenUrl: string;
  scope: string;
  accessToken: string;
}

export type AuthConfig =
  | AuthNone
  | AuthBearer
  | AuthBasic
  | AuthApiKey
  | AuthOAuth2;

export interface RequestBody {
  type: BodyType;
  json: string;
  raw: string;
  formData: FormDataRow[];
  urlEncoded: KeyValueRow[];
}

export interface RequestDraft {
  method: HttpMethod;
  url: string;
  params: KeyValueRow[];
  headers: KeyValueRow[];
  cookies: KeyValueRow[];
  auth: AuthConfig;
  body: RequestBody;
}

export interface ResponseHeader {
  key: string;
  value: string;
}

export interface ResponseCookie {
  name: string;
  value: string;
  raw: string;
}

export type ResponseErrorKind =
  | "network"
  | "http"
  | "abort"
  | "timeout"
  | "invalid"
  | "proxy";

export interface ResponseError {
  kind: ResponseErrorKind;
  message: string;
  status?: number;
  details?: string;
}

export interface ResponseState {
  status: number | null;
  statusText: string;
  headers: ResponseHeader[];
  cookies: ResponseCookie[];
  body: string;
  size: number;
  timeMs: number;
  contentType: string;
  error: ResponseError | null;
  isEmpty: boolean;
}

export type RequestStatus = "idle" | "loading" | "success" | "error" | "cancelled";

export interface HistoryItem {
  id: string;
  method: HttpMethod;
  url: string;
  status: number | null;
  timeMs: number;
  timestamp: number;
  draft: RequestDraft;
}

export interface SavedRequest {
  id: string;
  name: string;
  collectionId: string;
  draft: RequestDraft;
  updatedAt: number;
  isFavorite?: boolean;
  lastUsedAt?: number;
}

export interface Collection {
  id: string;
  name: string;
  order: number;
}

export interface EnvVariable {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
  sensitive: boolean;
}

export interface Environment {
  id: string;
  name: string;
  variables: EnvVariable[];
}

export type RequestTab =
  | "params"
  | "authorization"
  | "headers"
  | "cookies"
  | "body";
export type ResponseTab = "body" | "headers" | "cookies" | "raw";
export type SidebarTab = "collections" | "history";
export type MobileWorkspaceTab = "request" | "response";

export type CodegenLanguage =
  | "curl"
  | "javascript-fetch"
  | "javascript-axios"
  | "typescript-fetch"
  | "python-requests"
  | "go"
  | "java"
  | "php";

export interface WorkspaceTab {
  id: string;
  title: string;
  draft: RequestDraft;
  response: ResponseState;
  requestStatus: RequestStatus;
  activeSavedRequestId: string | null;
  baselineDraft: RequestDraft | null;
  requestTab: RequestTab;
  responseTab: ResponseTab;
}

export const EXPLORER_SHORTCUTS = [
  { keys: ["Ctrl/⌘", "K"], description: "Open command palette / search" },
  { keys: ["Ctrl/⌘", "Enter"], description: "Send request (or cancel if sending)" },
  { keys: ["Ctrl/⌘", "S"], description: "Save request" },
  { keys: ["Ctrl/⌘", "Shift", "N"], description: "New request tab" },
  { keys: ["Ctrl/⌘", "L"], description: "Focus URL bar" },
  { keys: ["Ctrl/⌘", "B"], description: "Open collections sidebar" },
  { keys: ["Ctrl/⌘", "H"], description: "Open history sidebar" },
  { keys: ["Ctrl/⌘", "Shift", "⌫"], description: "Clear request and response" },
  { keys: ["?"], description: "Show keyboard shortcuts" },
  { keys: ["Esc"], description: "Close dialog or panel" },
] as const;

export function createEmptyKeyValueRow(): KeyValueRow {
  return {
    id: crypto.randomUUID(),
    key: "",
    value: "",
    enabled: true,
    description: "",
  };
}

export function createEmptyFormDataRow(): FormDataRow {
  return {
    id: crypto.randomUUID(),
    key: "",
    value: "",
    type: "text",
    enabled: true,
  };
}

export function createDefaultBody(): RequestBody {
  return {
    type: "none",
    json: "{\n  \n}",
    raw: "",
    formData: [createEmptyFormDataRow()],
    urlEncoded: [createEmptyKeyValueRow()],
  };
}

export function createDefaultDraft(): RequestDraft {
  return {
    method: "GET",
    url: "",
    params: [createEmptyKeyValueRow()],
    headers: [createEmptyKeyValueRow()],
    cookies: [createEmptyKeyValueRow()],
    auth: { type: "none" },
    body: createDefaultBody(),
  };
}

export function createWorkspaceTab(
  partial?: Partial<Omit<WorkspaceTab, "id">> & { id?: string }
): WorkspaceTab {
  const draft = normalizeDraft(partial?.draft ?? createDefaultDraft());
  return {
    id: partial?.id ?? crypto.randomUUID(),
    title: partial?.title ?? "Untitled",
    draft,
    response: partial?.response ?? createIdleResponse(),
    requestStatus: partial?.requestStatus ?? "idle",
    activeSavedRequestId: partial?.activeSavedRequestId ?? null,
    baselineDraft:
      partial?.baselineDraft === undefined
        ? cloneDraftSnapshot(draft)
        : partial.baselineDraft
          ? cloneDraftSnapshot(partial.baselineDraft)
          : null,
    requestTab: partial?.requestTab ?? "params",
    responseTab: partial?.responseTab ?? "body",
  };
}

function cloneDraftSnapshot(draft: RequestDraft): RequestDraft {
  return structuredClone(normalizeDraft(draft));
}

/** Compare drafts ignoring ephemeral row ids for empty-state detection. */
export function isEffectivelyEmptyDraft(draft: RequestDraft): boolean {
  const normalized = normalizeDraft(draft);
  if (normalized.method !== "GET") return false;
  if (normalized.url.trim() !== "" && normalized.url !== "{{baseUrl}}/users") {
    return false;
  }
  if (normalized.auth.type !== "none") return false;
  if (normalized.body.type !== "none") return false;
  const hasParam = normalized.params.some((r) => r.key.trim() || r.value.trim());
  const hasHeader = normalized.headers.some(
    (r) =>
      (r.key.trim() || r.value.trim()) &&
      !(r.key.toLowerCase() === "accept" && r.value === "application/json")
  );
  const hasCookie = normalized.cookies.some((r) => r.key.trim() || r.value.trim());
  return !hasParam && !hasHeader && !hasCookie;
}

export function createIdleResponse(): ResponseState {
  return {
    status: null,
    statusText: "",
    headers: [],
    cookies: [],
    body: "",
    size: 0,
    timeMs: 0,
    contentType: "",
    error: null,
    isEmpty: true,
  };
}

export function normalizeDraft(draft: Partial<RequestDraft> & Pick<RequestDraft, "method" | "url">): RequestDraft {
  const base = createDefaultDraft();
  return {
    ...base,
    ...draft,
    params: draft.params ?? base.params,
    headers: draft.headers ?? base.headers,
    cookies: draft.cookies ?? base.cookies,
    auth: draft.auth ?? base.auth,
    body: draft.body ?? base.body,
  };
}
