import type {
  Collection,
  Environment,
  HistoryItem,
  RequestDraft,
  SavedRequest,
} from "../types";
import {
  createDefaultBody,
  createEmptyKeyValueRow,
} from "../types";

const COL_AUTH = "col_auth";
const COL_USERS = "col_users";

/** Known seed IDs used to strip demo workspace data during persistence migration. */
export const SEED_COLLECTION_IDS = [COL_AUTH, COL_USERS] as const;
export const SEED_REQUEST_IDS = [
  "req_login",
  "req_refresh",
  "req_logout",
  "req_get_users",
  "req_get_user",
  "req_create_user",
  "req_update_user",
  "req_delete_user",
] as const;
export const SEED_ENVIRONMENT_IDS = ["env_dev", "env_staging"] as const;

function draft(
  partial: Partial<RequestDraft> & Pick<RequestDraft, "method" | "url">
): RequestDraft {
  return {
    params: [createEmptyKeyValueRow()],
    headers: [
      {
        id: crypto.randomUUID(),
        key: "Accept",
        value: "application/json",
        enabled: true,
        description: "",
      },
    ],
    cookies: [createEmptyKeyValueRow()],
    auth: { type: "none" },
    body: createDefaultBody(),
    ...partial,
  };
}

export function createSeedCollections(): Collection[] {
  return [
    { id: COL_AUTH, name: "Authentication", order: 0 },
    { id: COL_USERS, name: "Users", order: 1 },
  ];
}

export function createSeedSavedRequests(): SavedRequest[] {
  const now = Date.now();
  return [
    {
      id: "req_login",
      name: "Login",
      collectionId: COL_AUTH,
      isFavorite: true,
      lastUsedAt: now,
      updatedAt: now,
      draft: draft({
        method: "POST",
        url: "{{baseUrl}}/auth/login",
        auth: { type: "none" },
        body: {
          ...createDefaultBody(),
          type: "json",
          json: JSON.stringify(
            {
              email: "ava.chen@example.com",
              password: "demo-password",
            },
            null,
            2
          ),
        },
      }),
    },
    {
      id: "req_refresh",
      name: "Refresh Token",
      collectionId: COL_AUTH,
      updatedAt: now,
      draft: draft({
        method: "POST",
        url: "{{baseUrl}}/auth/refresh",
        body: {
          ...createDefaultBody(),
          type: "json",
          json: JSON.stringify(
            {
              refreshToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.demo.refresh",
            },
            null,
            2
          ),
        },
      }),
    },
    {
      id: "req_logout",
      name: "Logout",
      collectionId: COL_AUTH,
      updatedAt: now,
      draft: draft({
        method: "POST",
        url: "{{baseUrl}}/auth/logout",
        auth: {
          type: "bearer",
          token: "{{accessToken}}",
        },
      }),
    },
    {
      id: "req_get_users",
      name: "Get Users",
      collectionId: COL_USERS,
      isFavorite: true,
      updatedAt: now,
      draft: draft({
        method: "GET",
        url: "{{baseUrl}}/users",
        params: [
          {
            id: crypto.randomUUID(),
            key: "limit",
            value: "20",
            enabled: true,
          },
          {
            id: crypto.randomUUID(),
            key: "offset",
            value: "0",
            enabled: true,
          },
        ],
        auth: {
          type: "bearer",
          token: "{{accessToken}}",
        },
      }),
    },
    {
      id: "req_get_user",
      name: "Get User",
      collectionId: COL_USERS,
      updatedAt: now,
      draft: draft({
        method: "GET",
        url: "{{baseUrl}}/users/{{userId}}",
        auth: {
          type: "bearer",
          token: "{{accessToken}}",
        },
      }),
    },
    {
      id: "req_create_user",
      name: "Create User",
      collectionId: COL_USERS,
      updatedAt: now,
      draft: draft({
        method: "POST",
        url: "{{baseUrl}}/users",
        auth: {
          type: "bearer",
          token: "{{accessToken}}",
        },
        body: {
          ...createDefaultBody(),
          type: "json",
          json: JSON.stringify(
            {
              name: "Jordan Lee",
              email: "jordan.lee@example.com",
              role: "member",
            },
            null,
            2
          ),
        },
      }),
    },
    {
      id: "req_update_user",
      name: "Update User",
      collectionId: COL_USERS,
      updatedAt: now,
      draft: draft({
        method: "PATCH",
        url: "{{baseUrl}}/users/{{userId}}",
        auth: {
          type: "bearer",
          token: "{{accessToken}}",
        },
        body: {
          ...createDefaultBody(),
          type: "json",
          json: JSON.stringify(
            { name: "Ava Chen-Updated", role: "owner" },
            null,
            2
          ),
        },
      }),
    },
    {
      id: "req_delete_user",
      name: "Delete User",
      collectionId: COL_USERS,
      updatedAt: now,
      draft: draft({
        method: "DELETE",
        url: "{{baseUrl}}/users/{{userId}}",
        auth: {
          type: "bearer",
          token: "{{accessToken}}",
        },
      }),
    },
  ];
}

export function createSeedEnvironments(): Environment[] {
  return [
    {
      id: "env_dev",
      name: "Development",
      variables: [
        {
          id: crypto.randomUUID(),
          key: "baseUrl",
          value: "https://api.demo.local",
          enabled: true,
          sensitive: false,
        },
        {
          id: crypto.randomUUID(),
          key: "apiKey",
          value: "demo_api_key_dev_12345",
          enabled: true,
          sensitive: true,
        },
        {
          id: crypto.randomUUID(),
          key: "accessToken",
          value: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.demo.access",
          enabled: true,
          sensitive: true,
        },
        {
          id: crypto.randomUUID(),
          key: "userId",
          value: "usr_01HXYZ",
          enabled: true,
          sensitive: false,
        },
      ],
    },
    {
      id: "env_staging",
      name: "Staging",
      variables: [
        {
          id: crypto.randomUUID(),
          key: "baseUrl",
          value: "https://api.staging.demo.local",
          enabled: true,
          sensitive: false,
        },
        {
          id: crypto.randomUUID(),
          key: "apiKey",
          value: "demo_api_key_staging",
          enabled: true,
          sensitive: true,
        },
        {
          id: crypto.randomUUID(),
          key: "accessToken",
          value: "",
          enabled: true,
          sensitive: true,
        },
        {
          id: crypto.randomUUID(),
          key: "userId",
          value: "usr_01HXYZ",
          enabled: true,
          sensitive: false,
        },
      ],
    },
  ];
}

export function createSeedHistory(): HistoryItem[] {
  return [];
}
