import type { AuthConfig, KeyValueRow, RequestBody, RequestDraft } from "../types";
import { substituteVariables } from "./env";
import { buildUrlWithParams, rowsToRecord } from "./url";

export interface ResolvedRequest {
  method: RequestDraft["method"];
  url: string;
  headers: Record<string, string>;
  body: string | null;
  bodyIsFormUrlEncoded: boolean;
}

function applyAuth(
  auth: AuthConfig,
  headers: Record<string, string>,
  params: KeyValueRow[],
  resolve: (s: string) => string
): { headers: Record<string, string>; params: KeyValueRow[] } {
  const nextHeaders = { ...headers };
  const nextParams = [...params];

  switch (auth.type) {
    case "bearer": {
      const token = resolve(auth.token);
      if (token) nextHeaders.Authorization = `Bearer ${token}`;
      break;
    }
    case "basic": {
      const username = resolve(auth.username);
      const password = resolve(auth.password);
      const encoded =
        typeof btoa !== "undefined"
          ? btoa(`${username}:${password}`)
          : Buffer.from(`${username}:${password}`).toString("base64");
      nextHeaders.Authorization = `Basic ${encoded}`;
      break;
    }
    case "apiKey": {
      const key = resolve(auth.key);
      const value = resolve(auth.value);
      if (!key) break;
      if (auth.location === "header") {
        nextHeaders[key] = value;
      } else {
        nextParams.push({
          id: "auth-api-key",
          key,
          value,
          enabled: true,
          description: "",
        });
      }
      break;
    }
    case "oauth2": {
      const token = resolve(auth.accessToken);
      if (token) nextHeaders.Authorization = `Bearer ${token}`;
      break;
    }
    default:
      break;
  }

  return { headers: nextHeaders, params: nextParams };
}

function resolveBody(
  body: RequestBody,
  resolve: (s: string) => string,
  headers: Record<string, string>
): { body: string | null; headers: Record<string, string>; bodyIsFormUrlEncoded: boolean } {
  const nextHeaders = { ...headers };

  switch (body.type) {
    case "none":
      return { body: null, headers: nextHeaders, bodyIsFormUrlEncoded: false };
    case "json": {
      if (!nextHeaders["Content-Type"] && !nextHeaders["content-type"]) {
        nextHeaders["Content-Type"] = "application/json";
      }
      return {
        body: resolve(body.json),
        headers: nextHeaders,
        bodyIsFormUrlEncoded: false,
      };
    }
    case "raw":
      return {
        body: resolve(body.raw),
        headers: nextHeaders,
        bodyIsFormUrlEncoded: false,
      };
    case "x-www-form-urlencoded": {
      if (!nextHeaders["Content-Type"] && !nextHeaders["content-type"]) {
        nextHeaders["Content-Type"] = "application/x-www-form-urlencoded";
      }
      const enabled = body.urlEncoded.filter((r) => r.enabled && r.key.trim());
      const encoded = enabled
        .map(
          (r) =>
            `${encodeURIComponent(resolve(r.key))}=${encodeURIComponent(resolve(r.value))}`
        )
        .join("&");
      return {
        body: encoded,
        headers: nextHeaders,
        bodyIsFormUrlEncoded: true,
      };
    }
    case "form-data": {
      // Text-only form data serialized as multipart-ish JSON envelope for proxy.
      // Files are represented by filename metadata only.
      if (!nextHeaders["Content-Type"] && !nextHeaders["content-type"]) {
        nextHeaders["Content-Type"] = "application/json";
        nextHeaders["X-Form-Data-Simulated"] = "true";
      }
      const payload: Record<string, string> = {};
      for (const row of body.formData) {
        if (!row.enabled || !row.key.trim()) continue;
        if (row.type === "file") {
          payload[resolve(row.key)] = row.fileName
            ? `[file:${row.fileName}]`
            : "[file]";
        } else {
          payload[resolve(row.key)] = resolve(row.value);
        }
      }
      return {
        body: JSON.stringify(payload),
        headers: nextHeaders,
        bodyIsFormUrlEncoded: false,
      };
    }
    default:
      return { body: null, headers: nextHeaders, bodyIsFormUrlEncoded: false };
  }
}

export function resolveRequestDraft(
  draft: RequestDraft,
  variables: Record<string, string>
): ResolvedRequest {
  const resolve = (s: string) => substituteVariables(s, variables);

  const headerRows = draft.headers.map((h) => ({
    ...h,
    key: resolve(h.key),
    value: resolve(h.value),
  }));

  let headers = rowsToRecord(headerRows);
  let params = draft.params.map((p) => ({
    ...p,
    key: resolve(p.key),
    value: resolve(p.value),
  }));

  const cookieParts = (draft.cookies ?? [])
    .filter((c) => c.enabled && c.key.trim())
    .map((c) => `${resolve(c.key)}=${resolve(c.value)}`);
  if (cookieParts.length > 0) {
    const existing = headers.Cookie || headers.cookie;
    headers.Cookie = existing
      ? `${existing}; ${cookieParts.join("; ")}`
      : cookieParts.join("; ");
  }

  const authApplied = applyAuth(draft.auth, headers, params, resolve);
  headers = authApplied.headers;
  params = authApplied.params;

  const resolvedUrl = resolve(draft.url);
  const urlWithParams = buildUrlWithParams(resolvedUrl, params);
  const bodyResult = resolveBody(draft.body, resolve, headers);

  return {
    method: draft.method,
    url: urlWithParams,
    headers: bodyResult.headers,
    body: bodyResult.body,
    bodyIsFormUrlEncoded: bodyResult.bodyIsFormUrlEncoded,
  };
}
