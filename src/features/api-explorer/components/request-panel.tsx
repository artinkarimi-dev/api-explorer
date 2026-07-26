"use client";

import { useMemo } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  buildVariableMap,
  findUnresolvedVariables,
  getActiveVariables,
  substituteVariables,
} from "../lib/env";
import { highlightTemplateVars } from "../lib/debug-hints";
import { buildUrlWithParams } from "../lib/url";
import { useExplorerStore } from "../store/explorer-store";
import type { RequestTab } from "../types";
import { AuthEditor } from "./auth-editor";
import { BodyEditor } from "./body-editor";
import { KeyValueEditor } from "./key-value-editor";

export function RequestPanel() {
  const draft = useExplorerStore((s) => s.draft);
  const setDraft = useExplorerStore((s) => s.setDraft);
  const requestTab = useExplorerStore((s) => s.requestTab);
  const setRequestTab = useExplorerStore((s) => s.setRequestTab);
  const environments = useExplorerStore((s) => s.environments);
  const activeEnvironmentId = useExplorerStore((s) => s.activeEnvironmentId);

  const varMap = useMemo(
    () =>
      buildVariableMap(getActiveVariables(environments, activeEnvironmentId)),
    [environments, activeEnvironmentId]
  );
  const resolvedKeys = useMemo(() => new Set(Object.keys(varMap)), [varMap]);

  const previewUrl = buildUrlWithParams(draft.url, draft.params);
  const resolvedPreview = substituteVariables(previewUrl, varMap);
  const unresolved = findUnresolvedVariables(previewUrl, varMap);
  const highlighted = highlightTemplateVars(previewUrl, resolvedKeys);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-border px-3 py-2">
        <p className="text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
          Request
        </p>
      </div>
      <Tabs
        value={requestTab}
        onValueChange={(v) => setRequestTab(v as RequestTab)}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="border-b border-border px-3">
          <TabsList className="h-auto w-full justify-start gap-0 overflow-x-auto rounded-none bg-transparent p-0">
            {(
              [
                ["params", "Params"],
                ["authorization", "Auth"],
                ["headers", "Headers"],
                ["cookies", "Cookies"],
                ["body", "Body"],
              ] as const
            ).map(([value, label]) => (
              <TabsTrigger
                key={value}
                value={value}
                className="rounded-none border-b-2 border-transparent px-3 py-2.5 data-active:border-primary data-active:bg-transparent"
              >
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <ScrollArea className="min-h-0 flex-1">
          <div className="p-3">
            <TabsContent value="params" className="mt-0 flex flex-col gap-3">
              <KeyValueEditor
                rows={draft.params}
                onChange={(params) => setDraft({ ...draft, params })}
                emptyLabel="No query parameters. Add one to append to the URL."
                showDescription
              />
              <div className="rounded-none border border-border/60 bg-muted/30 px-3 py-2">
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Preview URL
                </p>
                <p className="mt-1 break-all font-mono text-xs">
                  {highlighted.map((part, i) => (
                    <span
                      key={i}
                      className={
                        part.unresolved
                          ? "rounded-sm bg-amber-500/20 text-amber-800 dark:text-amber-300"
                          : undefined
                      }
                    >
                      {part.text}
                    </span>
                  ))}
                </p>
                {unresolved.length > 0 ? (
                  <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
                    Unresolved:{" "}
                    {unresolved.map((v) => `{{${v}}}`).join(", ")}
                  </p>
                ) : (
                  <p className="mt-2 break-all font-mono text-[11px] text-muted-foreground">
                    Resolved: {resolvedPreview}
                  </p>
                )}
              </div>
            </TabsContent>
            <TabsContent value="authorization" className="mt-0">
              <AuthEditor
                auth={draft.auth}
                onChange={(auth) => setDraft({ ...draft, auth })}
              />
            </TabsContent>
            <TabsContent value="headers" className="mt-0">
              <KeyValueEditor
                rows={draft.headers}
                onChange={(headers) => setDraft({ ...draft, headers })}
                suggestHeaders
                emptyLabel="No headers yet."
                showDescription
              />
            </TabsContent>
            <TabsContent value="cookies" className="mt-0">
              <p className="mb-3 text-sm text-muted-foreground">
                Cookies are sent as a single <code className="font-mono text-xs">Cookie</code>{" "}
                header when the request is executed.
              </p>
              <KeyValueEditor
                rows={draft.cookies ?? []}
                onChange={(cookies) => setDraft({ ...draft, cookies })}
                keyPlaceholder="Name"
                valuePlaceholder="Value"
                emptyLabel="No cookies yet."
              />
            </TabsContent>
            <TabsContent value="body" className="mt-0">
              <BodyEditor
                body={draft.body}
                onChange={(body) => setDraft({ ...draft, body })}
              />
            </TabsContent>
          </div>
        </ScrollArea>
      </Tabs>
    </div>
  );
}
