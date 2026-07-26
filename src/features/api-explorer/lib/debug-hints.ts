import type { ResponseError, ResponseErrorKind } from "../types";

const STATUS_HINTS: Record<number, string> = {
  400: "The request was invalid. Check parameters, headers, and body.",
  401: "Authentication is missing or invalid.",
  403: "You don't have permission to access this resource.",
  404: "Endpoint not found.",
  405: "This method is not allowed for the endpoint.",
  408: "The server timed out waiting for the request.",
  409: "The request conflicts with the current state of the resource.",
  422: "The request was well-formed but failed validation.",
  429: "Too many requests. Try again later.",
  500: "The server encountered an unexpected error.",
  502: "Bad gateway. An upstream service may be unavailable.",
  503: "Service unavailable. Try again later.",
  504: "Gateway timeout. An upstream service took too long.",
};

const KIND_HINTS: Record<ResponseErrorKind, string> = {
  network: "Unable to reach the server. Check the URL, network, and CORS/proxy settings.",
  http: "The server returned an error response.",
  abort: "The request was cancelled before it completed.",
  timeout: "The request timed out. Try again or increase the timeout.",
  invalid: "The request URL or configuration is invalid.",
  proxy: "The proxy could not complete this request.",
};

export function getStatusHint(status: number | null | undefined): string | null {
  if (status == null) return null;
  return STATUS_HINTS[status] ?? null;
}

export function getErrorHint(error: ResponseError | null): string | null {
  if (!error) return null;
  const fromStatus = getStatusHint(error.status);
  if (fromStatus) return fromStatus;
  return KIND_HINTS[error.kind] ?? null;
}

export function highlightTemplateVars(
  input: string,
  resolvedKeys: Set<string>
): { text: string; unresolved: boolean }[] {
  const parts: { text: string; unresolved: boolean }[] = [];
  const pattern = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;
  let last = 0;
  for (const match of input.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) {
      parts.push({ text: input.slice(last, index), unresolved: false });
    }
    const key = match[1];
    parts.push({
      text: match[0],
      unresolved: !resolvedKeys.has(key),
    });
    last = index + match[0].length;
  }
  if (last < input.length) {
    parts.push({ text: input.slice(last), unresolved: false });
  }
  return parts.length ? parts : [{ text: input, unresolved: false }];
}
