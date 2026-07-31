import assert from "node:assert/strict";
import test from "node:test";
import { createSharedCollectionBundle, parseSharedCollectionBundle, sanitizeDraftForSharing } from "../src/features/api-explorer/lib/collection-sharing";
import type { Collection, RequestDraft, SavedRequest } from "../src/features/api-explorer/types";

function draft(overrides: Partial<RequestDraft> = {}): RequestDraft {
  return {
    method: "GET",
    url: "https://api.example.com/users",
    params: [],
    headers: [],
    cookies: [],
    auth: { type: "none" },
    body: { type: "none", json: "", raw: "", formData: [], urlEncoded: [] },
    ...overrides,
  };
}

test("removes sensitive values from direct URL query parameters", () => {
  const result = sanitizeDraftForSharing(draft({ url: "https://api.example.com/users?page=2&access_token=secret&api-key=key" }));
  assert.equal(result.draft.url, "https://api.example.com/users?page=2&access_token=&api-key=");
  assert.equal(result.removed, 2);
});

test("removes encoded sensitive URL keys without changing safe values", () => {
  const result = sanitizeDraftForSharing(draft({ url: "https://api.example.com?client%5Fsecret=secret&filter=active" }));
  assert.equal(result.draft.url, "https://api.example.com?client%5Fsecret=&filter=active");
  assert.equal(result.removed, 1);
});

test("removes URL credentials and OAuth fragment values", () => {
  const result = sanitizeDraftForSharing(draft({ url: "https://user:password@example.com/callback#access_token=secret&state=safe" }));
  assert.equal(result.draft.url, "https://user:@example.com/callback#access_token=&state=safe");
  assert.equal(result.removed, 2);
});

test("preserves unresolved environment variables and relative URLs", () => {
  const templated = sanitizeDraftForSharing(draft({ url: "{{baseUrl}}/users?token={{accessToken}}&page=1" }));
  const relative = sanitizeDraftForSharing(draft({ url: "/users?password=secret&sort=name" }));
  assert.equal(templated.draft.url, "{{baseUrl}}/users?token=&page=1");
  assert.equal(relative.draft.url, "/users?password=&sort=name");
  assert.equal(templated.removed, 1);
  assert.equal(relative.removed, 1);
});

test("sanitizes all supported request secret locations", () => {
  const result = sanitizeDraftForSharing(draft({
    url: "https://api.example.com?token=url-secret",
    params: [{ id: "1", key: "api_key", value: "param-secret", enabled: true }],
    headers: [{ id: "2", key: "Authorization", value: "Bearer header-secret", enabled: true }],
    cookies: [{ id: "3", key: "session", value: "cookie-secret", enabled: true }],
    auth: { type: "bearer", token: "auth-secret" },
    body: {
      type: "json",
      json: JSON.stringify({ password: "json-secret", profile: { name: "safe" } }),
      raw: "safe raw text",
      formData: [{ id: "4", key: "client_secret", value: "form-secret", type: "text", enabled: true }],
      urlEncoded: [{ id: "5", key: "refresh_token", value: "encoded-secret", enabled: true }],
    },
  }));
  assert.equal(result.removed, 8);
  assert.equal(result.draft.url, "https://api.example.com?token=");
  assert.equal(result.draft.params[0].value, "");
  assert.equal(result.draft.headers[0].value, "");
  assert.equal(result.draft.cookies[0].value, "");
  assert.deepEqual(result.draft.auth, { type: "bearer", token: "" });
  assert.equal(JSON.parse(result.draft.body.json).password, "");
  assert.equal(result.draft.body.formData[0].value, "");
  assert.equal(result.draft.body.urlEncoded[0].value, "");
});

test("exports only the selected collection and imports with fresh identifiers", () => {
  const collection: Collection = { id: "collection-a", name: "Security Tests", order: 1 };
  const requests: SavedRequest[] = [
    { id: "request-a", name: "Protected", collectionId: "collection-a", draft: draft({ url: "https://api.example.com?token=secret" }), updatedAt: 1 },
    { id: "request-b", name: "Other", collectionId: "collection-b", draft: draft(), updatedAt: 1 },
  ];
  const bundle = createSharedCollectionBundle(collection, requests);
  assert.equal(bundle.requests.length, 1);
  assert.equal(bundle.security.removedValues, 1);
  const imported = parseSharedCollectionBundle(JSON.stringify(bundle));
  assert.equal(imported.collection.name, collection.name);
  assert.equal(imported.requests.length, 1);
  assert.notEqual(imported.collection.id, collection.id);
  assert.notEqual(imported.requests[0].id, requests[0].id);
  assert.equal(imported.requests[0].collectionId, imported.collection.id);
  assert.equal(imported.requests[0].draft.url, "https://api.example.com?token=");
});

test("rejects unsupported and malformed shared payloads", () => {
  assert.throws(() => parseSharedCollectionBundle("{}"), /Unsupported shared collection format/);
  assert.throws(() => parseSharedCollectionBundle(JSON.stringify({ format: "api-explorer-shared-collection", version: 99 })), /Unsupported shared collection version/);
});
