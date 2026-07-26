export const mockUsers = [
  {
    id: "usr_01HXYZ",
    name: "Ava Chen",
    email: "ava.chen@example.com",
    role: "admin",
    createdAt: "2025-11-02T14:22:00.000Z",
  },
  {
    id: "usr_01HYAB",
    name: "Marcus Webb",
    email: "marcus.webb@example.com",
    role: "member",
    createdAt: "2025-12-18T09:05:00.000Z",
  },
  {
    id: "usr_01HYCD",
    name: "Sofia Alvarez",
    email: "sofia.alvarez@example.com",
    role: "member",
    createdAt: "2026-01-09T16:41:00.000Z",
  },
];

export const mockUserDetail = mockUsers[0];

export const mockCreatedUser = {
  id: "usr_01NEW1",
  name: "Jordan Lee",
  email: "jordan.lee@example.com",
  role: "member",
  createdAt: "2026-07-22T10:00:00.000Z",
};

export const mockUpdatedUser = {
  ...mockUserDetail,
  name: "Ava Chen-Updated",
  role: "owner",
  updatedAt: "2026-07-22T10:05:00.000Z",
};

export const mockLoginResponse = {
  accessToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.demo.access",
  refreshToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.demo.refresh",
  expiresIn: 3600,
  tokenType: "Bearer",
  user: {
    id: "usr_01HXYZ",
    email: "ava.chen@example.com",
    name: "Ava Chen",
  },
};

export const mockRefreshResponse = {
  accessToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.demo.access.refreshed",
  expiresIn: 3600,
  tokenType: "Bearer",
};
