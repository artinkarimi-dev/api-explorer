"use client";

import { ArrowClockwiseIcon, TrashIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { getErrorHint, getStatusHint } from "../lib/debug-hints";
import { formatBytes, formatDuration } from "../lib/url";
import { useExplorerStore } from "../store/explorer-store";
import type { ResponseTab } from "../types";
import { statusBg } from "./method-badge";
import { ResponseBodyView } from "./response-body-view";

export function ResponsePanel() {
  const response = useExplorerStore((s) => s.response);
  const requestStatus = useExplorerStore((s) => s.requestStatus);
  const responseTab = useExplorerStore((s) => s.responseTab);
  const setResponseTab = useExplorerStore((s) => s.setResponseTab);
  const clearResponse = useExplorerStore((s) => s.clearResponse);
  const retryRequest = useExplorerStore((s) => s.retryRequest);
  const draft = useExplorerStore((s) => s.draft);
  const setRequestTab = useExplorerStore((s) => s.setRequestTab);
  const setMobileWorkspaceTab = useExplorerStore((s) => s.setMobileWorkspaceTab);

  const isLoading = requestStatus === "loading";
  const hasResponse =
    requestStatus === "success" ||
    requestStatus === "error" ||
    requestStatus === "cancelled" ||
    response.status !== null ||
    Boolean(response.error);

  const errorHint = getErrorHint(response.error);
  const statusHint = getStatusHint(response.status);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <p className="text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
          Response
        </p>
        {hasResponse && !isLoading ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={clearResponse}
            aria-label="Clear response"
          >
            <TrashIcon className="size-3.5" />
            Clear
          </Button>
        ) : null}
      </div>

      {isLoading ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6">
          <div
            className="size-8 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-primary"
            aria-hidden
          />
          <p className="text-sm text-muted-foreground">Sending request…</p>
        </div>
      ) : null}

      {!isLoading && !hasResponse ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
          <p className="text-sm font-medium">No response yet</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Configure your request and press Send to inspect status, headers,
            body, and timing.
          </p>
        </div>
      ) : null}

      {!isLoading && hasResponse && response.error && response.error.kind === "abort" ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
          <p className="text-sm font-medium">Request cancelled</p>
          <p className="text-sm text-muted-foreground">{response.error.message}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void retryRequest()}>
            <ArrowClockwiseIcon className="size-4" />
            Retry
          </Button>
        </div>
      ) : null}

      {!isLoading && hasResponse && response.error && response.error.kind !== "abort" ? (
        <div className="flex flex-1 flex-col gap-4 p-4">
          <div
            className="border border-destructive/30 bg-destructive/5 p-4"
            role="alert"
          >
            <p className="text-sm font-semibold text-destructive">
              {response.error.message}
            </p>
            {response.error.status != null ? (
              <p className="mt-1 font-mono text-xs text-muted-foreground">
                HTTP {response.error.status}
              </p>
            ) : null}
            {errorHint ? (
              <p className="mt-2 text-sm text-foreground/90">{errorHint}</p>
            ) : null}
            {response.error.details ? (
              <p className="mt-2 text-sm text-muted-foreground">
                {response.error.details}
              </p>
            ) : null}
            <div className="mt-3 space-y-1 font-mono text-xs text-muted-foreground">
              <p>
                {draft.method} {draft.url}
              </p>
              {response.timeMs > 0 ? <p>{formatDuration(response.timeMs)}</p> : null}
            </div>
            <p className="mt-2 text-xs tracking-wide text-muted-foreground uppercase">
              {response.error.kind} error
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void retryRequest()}
            >
              <ArrowClockwiseIcon className="size-4" />
              Retry
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setMobileWorkspaceTab("request");
                document.getElementById("request-url-input")?.focus();
              }}
            >
              Edit URL
            </Button>
            {response.error.kind === "invalid" || response.error.status === 401 ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setRequestTab(
                    response.error?.status === 401 ? "authorization" : "params"
                  );
                  setMobileWorkspaceTab("request");
                }}
              >
                {response.error.status === 401 ? "Check auth" : "Check params"}
              </Button>
            ) : null}
          </div>
          {response.body ? (
            <pre className="overflow-auto border border-border/60 bg-muted/20 p-3 font-mono text-xs">
              {response.body}
            </pre>
          ) : null}
        </div>
      ) : null}

      {!isLoading && hasResponse && !response.error ? (
        <>
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
            <span
              className={cn(
                "inline-flex items-center border px-2 py-0.5 font-mono text-xs font-semibold",
                statusBg(response.status)
              )}
            >
              {response.status ?? "—"}{" "}
              {response.statusText ? (
                <span className="ml-1 font-sans font-medium normal-case tracking-normal">
                  {response.statusText}
                </span>
              ) : null}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatDuration(response.timeMs)}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatBytes(response.size)}
            </span>
            {response.contentType ? (
              <span className="truncate font-mono text-xs text-muted-foreground">
                {response.contentType}
              </span>
            ) : null}
            {statusHint && response.status && response.status >= 400 ? (
              <span className="w-full text-xs text-muted-foreground">
                {statusHint}
              </span>
            ) : null}
          </div>

          <Tabs
            value={responseTab}
            onValueChange={(v) => setResponseTab(v as ResponseTab)}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="border-b border-border px-3">
              <TabsList variant="line" className="h-auto w-full justify-start bg-transparent p-0">
                {(
                  [
                    ["body", "Body"],
                    ["headers", "Headers"],
                    ["cookies", "Cookies"],
                    ["raw", "Raw"],
                  ] as const
                ).map(([value, label]) => (
                  <TabsTrigger
                    key={value}
                    value={value}
                    className="rounded-none px-3 py-2.5"
                  >
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            <ScrollArea className="min-h-0 flex-1">
              <div className="p-3">
                <TabsContent value="body" className="mt-0">
                  <ResponseBodyView
                    body={response.body}
                    contentType={response.contentType}
                  />
                </TabsContent>
                <TabsContent value="headers" className="mt-0">
                  {response.headers.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No headers</p>
                  ) : (
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-border text-[11px] tracking-wide text-muted-foreground uppercase">
                          <th className="py-2 pr-4 font-medium">Header</th>
                          <th className="py-2 font-medium">Value</th>
                        </tr>
                      </thead>
                      <tbody>
                        {response.headers.map((h, i) => (
                          <tr key={`${h.key}-${i}`} className="border-b border-border/50">
                            <td className="py-2 pr-4 align-top font-mono text-xs">
                              {h.key}
                            </td>
                            <td className="py-2 break-all font-mono text-xs">
                              {h.value}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </TabsContent>
                <TabsContent value="cookies" className="mt-0">
                  {response.cookies.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No cookies in this response
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {response.cookies.map((c) => (
                        <li
                          key={c.name}
                          className="border border-border/60 bg-muted/20 p-3 font-mono text-xs"
                        >
                          <div className="font-semibold">{c.name}</div>
                          <div className="mt-1 break-all text-muted-foreground">
                            {c.value}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </TabsContent>
                <TabsContent value="raw" className="mt-0">
                  <ResponseBodyView
                    body={response.body}
                    contentType="text/plain"
                    forceRaw
                  />
                </TabsContent>
              </div>
            </ScrollArea>
          </Tabs>
        </>
      ) : null}
    </div>
  );
}
