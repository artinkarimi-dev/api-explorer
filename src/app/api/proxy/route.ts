import { NextResponse } from "next/server";

export const runtime = "nodejs";

interface ProxyBody {
  method?: string;
  url?: string;
  headers?: Record<string, string>;
  body?: string | null;
  timeoutMs?: number;
}

const ALLOWED_METHODS = new Set([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
]);

export async function POST(request: Request) {
  let payload: ProxyBody;
  try {
    payload = (await request.json()) as ProxyBody;
  } catch {
    return NextResponse.json(
      {
        error: {
          kind: "invalid",
          message: "Invalid JSON proxy payload",
        },
      },
      { status: 400 }
    );
  }

  const method = (payload.method ?? "GET").toUpperCase();
  const url = payload.url?.trim();

  if (!url) {
    return NextResponse.json(
      { error: { kind: "invalid", message: "URL is required" } },
      { status: 400 }
    );
  }

  if (!ALLOWED_METHODS.has(method)) {
    return NextResponse.json(
      { error: { kind: "invalid", message: `Unsupported method: ${method}` } },
      { status: 400 }
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return NextResponse.json(
      {
        error: {
          kind: "invalid",
          message: "Invalid URL",
          details: "Provide an absolute http(s) URL after environment substitution.",
        },
      },
      { status: 400 }
    );
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return NextResponse.json(
      {
        error: {
          kind: "invalid",
          message: "Only http and https URLs are allowed",
        },
      },
      { status: 400 }
    );
  }

  const timeoutMs = Math.min(Math.max(payload.timeoutMs ?? 30000, 1000), 120000);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  // Forward client abort
  request.signal.addEventListener("abort", () => controller.abort(), {
    once: true,
  });

  const headers = new Headers();
  if (payload.headers) {
    for (const [key, value] of Object.entries(payload.headers)) {
      if (!key.trim()) continue;
      const lower = key.toLowerCase();
      if (lower === "host" || lower === "content-length") continue;
      headers.set(key, value);
    }
  }

  const init: RequestInit = {
    method,
    headers,
    signal: controller.signal,
    redirect: "manual",
  };

  if (
    payload.body != null &&
    method !== "GET" &&
    method !== "HEAD"
  ) {
    init.body = payload.body;
  }

  const started = performance.now();

  try {
    const upstream = await fetch(parsed.toString(), init);
    const timeMs = Math.round(performance.now() - started);
    const buffer = await upstream.arrayBuffer();
    const body = new TextDecoder().decode(buffer);
    const size = buffer.byteLength;

    const responseHeaders: { key: string; value: string }[] = [];
    upstream.headers.forEach((value, key) => {
      responseHeaders.push({ key, value });
    });

    const contentType = upstream.headers.get("content-type") ?? "";

    return NextResponse.json({
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
      body: method === "HEAD" ? "" : body,
      timeMs,
      size: method === "HEAD" ? 0 : size,
      contentType,
    });
  } catch (e) {
    const timeMs = Math.round(performance.now() - started);
    const aborted = controller.signal.aborted;
    const isTimeout = aborted && !request.signal.aborted;

    return NextResponse.json(
      {
        status: null,
        statusText: "",
        headers: [],
        body: "",
        timeMs,
        size: 0,
        contentType: "",
        error: {
          kind: aborted ? (isTimeout ? "timeout" : "abort") : "network",
          message: aborted
            ? isTimeout
              ? "Request timed out"
              : "Request cancelled"
            : e instanceof Error
              ? e.message
              : "Failed to reach destination",
          details:
            e instanceof Error && "cause" in e
              ? String((e as Error & { cause?: unknown }).cause ?? "")
              : undefined,
        },
      },
      { status: 502 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
