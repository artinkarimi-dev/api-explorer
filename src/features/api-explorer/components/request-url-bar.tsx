"use client";

import {
  ArrowsClockwiseIcon,
  PaperPlaneTiltIcon,
  StopIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Kbd } from "@/components/ui/kbd";
import {
  buildVariableMap,
  findUnresolvedVariables,
  getActiveVariables,
} from "../lib/env";
import type { HttpMethod } from "../types";
import { useExplorerStore } from "../store/explorer-store";
import { ConfirmDialog } from "./confirm-dialogs";
import { MethodBadge } from "./method-badge";

const METHODS: HttpMethod[] = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
];

export function RequestUrlBar() {
  const draft = useExplorerStore((s) => s.draft);
  const patchDraft = useExplorerStore((s) => s.patchDraft);
  const sendRequest = useExplorerStore((s) => s.sendRequest);
  const cancelRequest = useExplorerStore((s) => s.cancelRequest);
  const clearRequest = useExplorerStore((s) => s.clearRequest);
  const clearResponse = useExplorerStore((s) => s.clearResponse);
  const requestStatus = useExplorerStore((s) => s.requestStatus);
  const environments = useExplorerStore((s) => s.environments);
  const activeEnvironmentId = useExplorerStore((s) => s.activeEnvironmentId);
  const isDirty = useExplorerStore((s) => s.isDirty);
  const isLoading = requestStatus === "loading";
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const activeEnv = environments.find((e) => e.id === activeEnvironmentId);
  const unresolved = useMemo(() => {
    const vars = buildVariableMap(
      getActiveVariables(environments, activeEnvironmentId)
    );
    const haystack = [
      draft.url,
      ...draft.headers.map((h) => `${h.key}${h.value}`),
      ...draft.params.map((p) => `${p.key}${p.value}`),
      draft.body.type === "json" ? draft.body.json : draft.body.raw,
      draft.auth.type === "bearer"
        ? draft.auth.token
        : draft.auth.type === "oauth2"
          ? draft.auth.accessToken
          : "",
    ].join("\n");
    return findUnresolvedVariables(haystack, vars);
  }, [draft, environments, activeEnvironmentId]);

  const doClear = () => {
    clearRequest();
    clearResponse();
  };

  const requestClear = () => {
    if (isDirty()) {
      setClearConfirmOpen(true);
      return;
    }
    doClear();
  };

  return (
    <div className="flex flex-col gap-2 border-b border-border p-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>
          Env:{" "}
          <span className="font-medium text-foreground">
            {activeEnv?.name ?? "None"}
          </span>
        </span>
        {unresolved.length > 0 ? (
          <span className="rounded-sm bg-amber-500/15 px-2 py-0.5 text-amber-800 dark:text-amber-300">
            Unresolved vars: {unresolved.map((v) => `{{${v}}}`).join(", ")}
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <Select
          value={draft.method}
          onValueChange={(value) => {
            if (!value) return;
            patchDraft({ method: value as HttpMethod });
          }}
        >
          <SelectTrigger
            className="w-full border border-border bg-muted/40 lg:w-[130px]"
            aria-label="HTTP method"
          >
            <SelectValue>
              <MethodBadge method={draft.method} size="md" />
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {METHODS.map((m) => (
              <SelectItem key={m} value={m}>
                <MethodBadge method={m} />
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Input
          id="request-url-input"
          value={draft.url}
          onChange={(e) => patchDraft({ url: e.target.value })}
          placeholder="https://api.example.com/v1/resource or {{baseUrl}}/users"
          className="flex-1 font-mono text-sm"
          spellCheck={false}
          aria-label="Request URL"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void sendRequest();
            }
          }}
        />

        <div className="flex flex-wrap items-center gap-1.5">
          {isLoading ? (
            <Button
              type="button"
              variant="destructive"
              onClick={cancelRequest}
              className="min-w-[96px]"
              aria-label="Cancel request"
            >
              <StopIcon className="size-4" />
              Cancel
            </Button>
          ) : (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    onClick={() => void sendRequest()}
                    className="min-w-[96px]"
                    aria-label="Send request"
                  >
                    <PaperPlaneTiltIcon className="size-4" />
                    Send
                  </Button>
                }
              />
              <TooltipContent>
                Send request <Kbd>⌘</Kbd>
                <Kbd>Enter</Kbd>
              </TooltipContent>
            </Tooltip>
          )}

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={requestClear}
                  aria-label="Clear request"
                >
                  <TrashIcon className="size-4" />
                </Button>
              }
            />
            <TooltipContent>
              Clear request <Kbd>⌘</Kbd>
              <Kbd>Shift</Kbd>
              <Kbd>⌫</Kbd>
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={() => void sendRequest()}
                  disabled={isLoading}
                  aria-label="Repeat request"
                >
                  <ArrowsClockwiseIcon className="size-4" />
                </Button>
              }
            />
            <TooltipContent>Repeat request</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <ConfirmDialog
        open={clearConfirmOpen}
        onOpenChange={setClearConfirmOpen}
        title="Clear request?"
        description="This will reset the current request and discard unsaved changes."
        confirmLabel="Clear"
        destructive
        onConfirm={doClear}
      />
    </div>
  );
}
