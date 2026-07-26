import { matchMockEndpoint } from "../mocks/matcher";
import type {
  RequestDraft,
  ResponseCookie,
  ResponseHeader,
  ResponseState,
} from "../types";
import { buildVariableMap, getActiveVariables } from "./env";
import { resolveRequestDraft } from "./resolve-request";
import type { Environment } from "../types";

export interface ExecuteOptions {
  draft: RequestDraft;
  environments: Environment[];
  activeEnvironmentId: string | null;
  signal?: AbortSignal;
  preferMock?: boolean;
}

function parseSetCookie(headers: ResponseHeader[]): ResponseCookie[] {
  return headers
    .filter((h) => h.key.toLowerCase() === "set-cookie")
    .map((h) => {
      const [pair] = h.value.split(";");
      const eq = pair.indexOf("=");
      if (eq === -1) {
        return { name: pair.trim(), value: "", raw: h.value };
      }
      return {
        name: pair.slice(0, eq).trim(),
        value: pair.slice(eq + 1).trim(),
        raw: h.value,
      };
    });
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true }
    );
  });
}

export async function executeRequest(
  options: ExecuteOptions
): Promise<ResponseState> {
  const variables = buildVariableMap(
    getActiveVariables(options.environments, options.activeEnvironmentId)
  );
  const resolved = resolveRequestDraft(options.draft, variables);

  const mock = matchMockEndpoint(resolved.method, resolved.url);
  if (mock && options.preferMock !== false) {
    try {
      await sleep(mock.delayMs, options.signal);
      return mock.response;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        return {
          status: null,
          statusText: "",
          headers: [],
          cookies: [],
          body: "",
          size: 0,
          timeMs: 0,
          contentType: "",
          error: {
            kind: "abort",
            message: "Request cancelled",
          },
          isEmpty: true,
        };
      }
      throw e;
    }
  }

  try {
    const started = performance.now();
    const res = await fetch("/api/proxy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        method: resolved.method,
        url: resolved.url,
        headers: resolved.headers,
        body: resolved.body,
      }),
      signal: options.signal,
    });

    const payload = (await res.json()) as {
      status?: number;
      statusText?: string;
      headers?: ResponseHeader[];
      body?: string;
      timeMs?: number;
      size?: number;
      contentType?: string;
      error?: { kind: string; message: string; details?: string; status?: number };
    };

    const timeMs = payload.timeMs ?? Math.round(performance.now() - started);

    if (!res.ok || payload.error) {
      const kind =
        (payload.error?.kind as ResponseState["error"] extends { kind: infer K }
          ? K
          : never) || "proxy";
      return {
        status: payload.error?.status ?? payload.status ?? res.status,
        statusText: payload.statusText ?? res.statusText,
        headers: payload.headers ?? [],
        cookies: parseSetCookie(payload.headers ?? []),
        body: payload.body ?? "",
        size: payload.size ?? 0,
        timeMs,
        contentType: payload.contentType ?? "",
        error: {
          kind: kind as NonNullable<ResponseState["error"]>["kind"],
          message: payload.error?.message ?? "Request failed",
          details: payload.error?.details,
          status: payload.error?.status ?? payload.status,
        },
        isEmpty: !(payload.body && payload.body.length > 0),
      };
    }

    const headers = payload.headers ?? [];
    const body = payload.body ?? "";
    return {
      status: payload.status ?? null,
      statusText: payload.statusText ?? "",
      headers,
      cookies: parseSetCookie(headers),
      body,
      size: payload.size ?? new TextEncoder().encode(body).length,
      timeMs,
      contentType: payload.contentType ?? "",
      error: null,
      isEmpty: body.length === 0,
    };
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") {
      return {
        status: null,
        statusText: "",
        headers: [],
        cookies: [],
        body: "",
        size: 0,
        timeMs: 0,
        contentType: "",
        error: { kind: "abort", message: "Request cancelled" },
        isEmpty: true,
      };
    }
    return {
      status: null,
      statusText: "",
      headers: [],
      cookies: [],
      body: "",
      size: 0,
      timeMs: 0,
      contentType: "",
      error: {
        kind: "network",
        message: e instanceof Error ? e.message : "Network error",
        details: "Unable to reach the proxy or the destination server.",
      },
      isEmpty: true,
    };
  }
}
