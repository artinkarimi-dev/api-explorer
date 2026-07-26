"use client";

import { EyeIcon, EyeSlashIcon, XIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AuthConfig, AuthType } from "../types";

interface AuthEditorProps {
  auth: AuthConfig;
  onChange: (auth: AuthConfig) => void;
}

export function AuthEditor({ auth, onChange }: AuthEditorProps) {
  const type = auth.type;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="auth-type">Auth type</Label>
        <Select
          value={type}
          onValueChange={(value) => {
            if (value == null) return;
            onChange(createAuth(value as AuthType));
          }}
          items={[
            { value: "none", label: "No Auth" },
            { value: "bearer", label: "Bearer Token" },
            { value: "basic", label: "Basic Auth" },
            { value: "apiKey", label: "API Key" },
            { value: "oauth2", label: "OAuth 2.0" },
          ]}
        >
          <SelectTrigger id="auth-type" className="w-full max-w-xs border-b-border">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No Auth</SelectItem>
            <SelectItem value="bearer">Bearer Token</SelectItem>
            <SelectItem value="basic">Basic Auth</SelectItem>
            <SelectItem value="apiKey">API Key</SelectItem>
            <SelectItem value="oauth2">OAuth 2.0</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {auth.type === "none" ? (
        <p className="text-sm text-muted-foreground">
          This request will be sent without authentication headers.
        </p>
      ) : null}

      {auth.type === "bearer" ? (
        <SecretField
          label="Token"
          value={auth.token}
          onChange={(token) => onChange({ ...auth, token })}
          onClear={() => onChange({ ...auth, token: "" })}
          placeholder="{{accessToken}}"
        />
      ) : null}

      {auth.type === "basic" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="basic-user">Username</Label>
            <Input
              id="basic-user"
              value={auth.username}
              onChange={(e) => onChange({ ...auth, username: e.target.value })}
              className="font-mono text-sm"
              autoComplete="username"
            />
          </div>
          <SecretField
            label="Password"
            value={auth.password}
            onChange={(password) => onChange({ ...auth, password })}
            onClear={() => onChange({ ...auth, password: "" })}
          />
        </div>
      ) : null}

      {auth.type === "apiKey" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="api-key-name">Key</Label>
            <Input
              id="api-key-name"
              value={auth.key}
              onChange={(e) => onChange({ ...auth, key: e.target.value })}
              placeholder="X-Api-Key"
              className="font-mono text-sm"
            />
          </div>
          <SecretField
            label="Value"
            value={auth.value}
            onChange={(value) => onChange({ ...auth, value })}
            onClear={() => onChange({ ...auth, value: "" })}
            placeholder="{{apiKey}}"
          />
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label>Add to</Label>
            <Select
              value={auth.location}
              onValueChange={(value) => {
                if (value !== "header" && value !== "query") return;
                onChange({ ...auth, location: value });
              }}
              items={[
                { value: "header", label: "Header" },
                { value: "query", label: "Query Parameter" },
              ]}
            >
              <SelectTrigger className="w-full max-w-xs border-b-border">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="header">Header</SelectItem>
                <SelectItem value="query">Query Parameter</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      ) : null}

      {auth.type === "oauth2" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="oauth-client-id">Client ID</Label>
            <Input
              id="oauth-client-id"
              value={auth.clientId}
              onChange={(e) => onChange({ ...auth, clientId: e.target.value })}
              className="font-mono text-sm"
            />
          </div>
          <SecretField
            label="Client Secret"
            value={auth.clientSecret}
            onChange={(clientSecret) => onChange({ ...auth, clientSecret })}
            onClear={() => onChange({ ...auth, clientSecret: "" })}
          />
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="oauth-auth-url">Authorization URL</Label>
            <Input
              id="oauth-auth-url"
              value={auth.authorizationUrl}
              onChange={(e) =>
                onChange({ ...auth, authorizationUrl: e.target.value })
              }
              className="font-mono text-sm"
              placeholder="https://..."
            />
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="oauth-token-url">Token URL</Label>
            <Input
              id="oauth-token-url"
              value={auth.tokenUrl}
              onChange={(e) => onChange({ ...auth, tokenUrl: e.target.value })}
              className="font-mono text-sm"
              placeholder="https://..."
            />
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="oauth-scope">Scope</Label>
            <Input
              id="oauth-scope"
              value={auth.scope}
              onChange={(e) => onChange({ ...auth, scope: e.target.value })}
              className="font-mono text-sm"
              placeholder="read write"
            />
          </div>
          <div className="sm:col-span-2">
            <SecretField
              label="Access Token"
              value={auth.accessToken}
              onChange={(accessToken) => onChange({ ...auth, accessToken })}
              onClear={() => onChange({ ...auth, accessToken: "" })}
              placeholder="Paste token or use {{accessToken}}"
            />
            <p className="mt-2 text-xs text-muted-foreground">
              Paste an access token to send as a Bearer header. Full OAuth
              redirect / PKCE is not supported in this build — configuration
              fields are for documentation only.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function createAuth(type: AuthType): AuthConfig {
  switch (type) {
    case "bearer":
      return { type: "bearer", token: "" };
    case "basic":
      return { type: "basic", username: "", password: "" };
    case "apiKey":
      return { type: "apiKey", key: "X-Api-Key", value: "", location: "header" };
    case "oauth2":
      return {
        type: "oauth2",
        clientId: "",
        clientSecret: "",
        authorizationUrl: "",
        tokenUrl: "",
        scope: "",
        accessToken: "",
      };
    default:
      return { type: "none" };
  }
}

function SecretField({
  label,
  value,
  onChange,
  onClear,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onClear: () => void;
  placeholder?: string;
}) {
  const [visible, setVisible] = useState(false);
  const id = label.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-1">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="font-mono text-sm"
          autoComplete="off"
        />
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? `Hide ${label}` : `Show ${label}`}
        >
          {visible ? <EyeSlashIcon className="size-4" /> : <EyeIcon className="size-4" />}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onClear}
          aria-label={`Clear ${label}`}
        >
          <XIcon className="size-4" />
        </Button>
      </div>
    </div>
  );
}
