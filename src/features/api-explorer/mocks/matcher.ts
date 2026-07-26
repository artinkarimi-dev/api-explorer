import type { HttpMethod, ResponseState } from "../types";
import {
  mockCreatedUser,
  mockLoginResponse,
  mockRefreshResponse,
  mockUpdatedUser,
  mockUserDetail,
  mockUsers,
} from "./responses";

export interface MockMatchResult {
  response: ResponseState;
  delayMs: number;
}

function jsonResponse(
  status: number,
  statusText: string,
  data: unknown,
  timeMs: number
): ResponseState {
  const body = data === null || data === undefined ? "" : JSON.stringify(data, null, 2);
  const size = new TextEncoder().encode(body).length;
  return {
    status,
    statusText,
    headers: [
      { key: "content-type", value: "application/json" },
      { key: "x-mock", value: "true" },
      { key: "x-request-id", value: `mock_${Date.now()}` },
    ],
    cookies: [],
    body,
    size,
    timeMs,
    contentType: "application/json",
    error: null,
    isEmpty: body.length === 0,
  };
}

function emptyResponse(
  status: number,
  statusText: string,
  timeMs: number
): ResponseState {
  return {
    status,
    statusText,
    headers: [
      { key: "x-mock", value: "true" },
      { key: "x-request-id", value: `mock_${Date.now()}` },
    ],
    cookies: [],
    body: "",
    size: 0,
    timeMs,
    contentType: "",
    error: null,
    isEmpty: true,
  };
}

function normalizePath(url: string): { pathname: string; searchParams: URLSearchParams } | null {
  try {
    const parsed = new URL(url);
    return {
      pathname: parsed.pathname.replace(/\/+$/, "") || "/",
      searchParams: parsed.searchParams,
    };
  } catch {
    return null;
  }
}

function isDemoHost(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return (
      host === "api.demo.local" ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.endsWith(".demo.local")
    );
  } catch {
    return url.includes("{{baseUrl}}") || url.startsWith("/users") || url.startsWith("/auth");
  }
}

/**
 * Match demo API paths against the mock catalog.
 * Works for resolved URLs under demo hosts and relative demo paths.
 */
export function matchMockEndpoint(
  method: HttpMethod,
  url: string
): MockMatchResult | null {
  const normalized = normalizePath(url);
  if (!normalized) {
    // Allow matching relative demo paths used before env resolution in docs
    const relative = url.replace(/^\{\{baseUrl\}\}/, "");
    const pathOnly = relative.split("?")[0]?.replace(/\/+$/, "") || "";
    if (!pathOnly.startsWith("/users") && !pathOnly.startsWith("/auth")) {
      return null;
    }
    return matchByPath(method, pathOnly, new URLSearchParams(relative.split("?")[1] ?? ""));
  }

  if (!isDemoHost(url) && !normalized.pathname.startsWith("/users") && !normalized.pathname.startsWith("/auth")) {
    // Only auto-mock when host looks like our demo API
    try {
      const host = new URL(url).hostname;
      if (host !== "api.demo.local") return null;
    } catch {
      return null;
    }
  }

  // Prefer api.demo.local; also allow matching path when baseUrl points there
  try {
    const host = new URL(url).hostname;
    if (host !== "api.demo.local" && host !== "localhost" && host !== "127.0.0.1") {
      return null;
    }
  } catch {
    return null;
  }

  return matchByPath(method, normalized.pathname, normalized.searchParams);
}

function matchByPath(
  method: HttpMethod,
  pathname: string,
  searchParams: URLSearchParams
): MockMatchResult | null {
  const delayMs = 220 + Math.floor(Math.random() * 280);
  const timeMs = delayMs;

  const userMatch = pathname.match(/^\/users\/([^/]+)$/);

  if (method === "GET" && pathname === "/users") {
    const limit = Number(searchParams.get("limit") ?? "20");
    const offset = Number(searchParams.get("offset") ?? "0");
    const slice = mockUsers.slice(offset, offset + limit);
    return {
      delayMs,
      response: jsonResponse(
        200,
        "OK",
        { data: slice, meta: { total: mockUsers.length, limit, offset } },
        timeMs
      ),
    };
  }

  if (method === "GET" && userMatch) {
    const id = userMatch[1];
    const user = mockUsers.find((u) => u.id === id) ?? {
      ...mockUserDetail,
      id,
    };
    return {
      delayMs,
      response: jsonResponse(200, "OK", user, timeMs),
    };
  }

  if (method === "POST" && pathname === "/users") {
    return {
      delayMs,
      response: jsonResponse(201, "Created", mockCreatedUser, timeMs),
    };
  }

  if (method === "PATCH" && userMatch) {
    return {
      delayMs,
      response: jsonResponse(
        200,
        "OK",
        { ...mockUpdatedUser, id: userMatch[1] },
        timeMs
      ),
    };
  }

  if (method === "PUT" && userMatch) {
    return {
      delayMs,
      response: jsonResponse(
        200,
        "OK",
        { ...mockUpdatedUser, id: userMatch[1] },
        timeMs
      ),
    };
  }

  if (method === "DELETE" && userMatch) {
    return {
      delayMs,
      response: emptyResponse(204, "No Content", timeMs),
    };
  }

  if (method === "POST" && pathname === "/auth/login") {
    return {
      delayMs,
      response: jsonResponse(200, "OK", mockLoginResponse, timeMs),
    };
  }

  if (method === "POST" && pathname === "/auth/refresh") {
    return {
      delayMs,
      response: jsonResponse(200, "OK", mockRefreshResponse, timeMs),
    };
  }

  if (method === "POST" && pathname === "/auth/logout") {
    return {
      delayMs,
      response: jsonResponse(200, "OK", { success: true }, timeMs),
    };
  }

  if (method === "OPTIONS" && (pathname.startsWith("/users") || pathname.startsWith("/auth"))) {
    return {
      delayMs: 120,
      response: {
        status: 204,
        statusText: "No Content",
        headers: [
          { key: "allow", value: "GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS" },
          { key: "x-mock", value: "true" },
        ],
        cookies: [],
        body: "",
        size: 0,
        timeMs: 120,
        contentType: "",
        error: null,
        isEmpty: true,
      },
    };
  }

  if (method === "HEAD" && pathname === "/users") {
    return {
      delayMs: 100,
      response: {
        status: 200,
        statusText: "OK",
        headers: [
          { key: "content-type", value: "application/json" },
          { key: "x-total-count", value: String(mockUsers.length) },
          { key: "x-mock", value: "true" },
        ],
        cookies: [],
        body: "",
        size: 0,
        timeMs: 100,
        contentType: "application/json",
        error: null,
        isEmpty: true,
      },
    };
  }

  return null;
}
