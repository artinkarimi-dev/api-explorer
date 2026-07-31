"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  exportCollectionBundle,
  parseCollectionBundle,
} from "../lib/collection-io";
import { exportRequestAsJson, parseCurl } from "../lib/curl";
import { generateCurl } from "../lib/codegen";
import { copyToClipboard } from "../lib/json";
import { parseSharedCollectionBundle, SHARED_COLLECTION_FORMAT } from "../lib/collection-sharing";
import { buildVariableMap, getActiveVariables } from "../lib/env";
import {
  importOpenApiDocument,
  parseOpenApiText,
  previewOpenApiImport,
} from "../lib/openapi-import";
import { resolveRequestDraft } from "../lib/resolve-request";
import { useExplorerStore } from "../store/explorer-store";

export function ImportDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [tab, setTab] = useState("curl");
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const setDraft = useExplorerStore((s) => s.setDraft);
  const importCollectionBundle = useExplorerStore((s) => s.importCollectionBundle);
  const importOpenApiResult = useExplorerStore((s) => s.importOpenApiResult);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setTab("curl");
          setText("");
          setPreview(null);
          setBusy(false);
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="overflow-x-hidden sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Import</DialogTitle>
        </DialogHeader>
        <Tabs value={tab} onValueChange={setTab} className="min-w-0">
          <TabsList className="w-full">
            <TabsTrigger value="curl" className="flex-1">
              cURL
            </TabsTrigger>
            <TabsTrigger value="collection" className="flex-1">
              Collection JSON
            </TabsTrigger>
            <TabsTrigger value="openapi" className="flex-1">
              API Spec
            </TabsTrigger>
          </TabsList>
          <TabsContent value="curl" className="mt-3 min-w-0 space-y-3">
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              wrap="off"
              className="field-sizing-fixed min-h-45 max-h-45 min-w-0 overflow-x-auto overflow-y-auto font-mono text-xs whitespace-pre"
              placeholder="Paste a cURL command…"
              spellCheck={false}
            />
          </TabsContent>
          <TabsContent value="collection" className="mt-3 min-w-0 space-y-3">
            <p className="text-sm text-muted-foreground">
              Import a native or shared API Explorer collection export (not Postman v2).
            </p>
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              wrap="off"
              className="field-sizing-fixed min-h-45 max-h-45 min-w-0 overflow-x-auto overflow-y-auto font-mono text-xs whitespace-pre"
              placeholder="Paste collection JSON…"
              spellCheck={false}
            />
            <input
              type="file"
              accept="application/json,.json"
              className="block w-full text-xs"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setText(await file.text());
              }}
            />
          </TabsContent>
          <TabsContent value="openapi" className="mt-3 min-w-0 space-y-3">
            <p className="text-sm text-muted-foreground">
              Upload or paste OpenAPI 3.x, Swagger 2.0, or AsyncAPI 2.x/3.x
              (JSON or YAML).
            </p>
            <Textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setPreview(null);
              }}
              wrap="off"
              className="field-sizing-fixed min-h-45 max-h-45 min-w-0 overflow-x-auto overflow-y-auto font-mono text-xs whitespace-pre"
              placeholder="Paste OpenAPI, Swagger, or AsyncAPI JSON or YAML…"
              spellCheck={false}
            />
            <input
              type="file"
              accept=".json,.yaml,.yml,.swagger,.asyncapi,application/json,application/yaml,text/yaml,text/x-yaml"
              className="block w-full text-xs"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setText(await file.text());
                setPreview(null);
              }}
            />
            {preview ? (
              <p className="text-sm text-foreground whitespace-pre-wrap">{preview}</p>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!text.trim() || busy}
              onClick={async () => {
                try {
                  setBusy(true);
                  const doc = await parseOpenApiText(text);
                  const result = importOpenApiDocument(doc);
                  const warningText =
                    result.warnings.length > 0
                      ? `\n${result.warnings.map((w) => `• ${w}`).join("\n")}`
                      : "";
                  setPreview(`${previewOpenApiImport(result)}${warningText}`);
                  toast.success("Specification looks valid");
                } catch (e) {
                  setPreview(null);
                  toast.error(e instanceof Error ? e.message : "Validation failed");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Validate & preview
            </Button>
          </TabsContent>
        </Tabs>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={busy || !text.trim()}
            onClick={async () => {
              try {
                setBusy(true);
                if (tab === "curl") {
                  const draft = parseCurl(text);
                  setDraft(draft);
                  toast.success("Imported cURL request");
                } else if (tab === "collection") {
                  const parsed = JSON.parse(text) as { format?: string };
                  const bundle = parsed.format === SHARED_COLLECTION_FORMAT
                    ? parseSharedCollectionBundle(text)
                    : parseCollectionBundle(text);
                  importCollectionBundle(bundle);
                  toast.success(`Imported collection “${bundle.collection.name}”`);
                } else {
                  const doc = await parseOpenApiText(text);
                  const result = importOpenApiDocument(doc);
                  importOpenApiResult(result);
                  const label =
                    result.kind === "asyncapi"
                      ? "operations"
                      : "endpoints";
                  toast.success(
                    `Imported ${result.endpointCount} ${label} into “${result.collection.name}”`
                  );
                  for (const warning of result.warnings.slice(0, 2)) {
                    toast.message(warning);
                  }
                }
                onOpenChange(false);
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Import failed");
              } finally {
                setBusy(false);
              }
            }}
          >
            Import
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ExportDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const draft = useExplorerStore((s) => s.draft);
  const environments = useExplorerStore((s) => s.environments);
  const activeEnvironmentId = useExplorerStore((s) => s.activeEnvironmentId);
  const collections = useExplorerStore((s) => s.collections);
  const savedRequests = useExplorerStore((s) => s.savedRequests);
  const [collectionId, setCollectionId] = useState("");

  const selectedCollectionId = collectionId || collections[0]?.id || "";

  const vars = buildVariableMap(
    getActiveVariables(environments, activeEnvironmentId)
  );
  const resolved = resolveRequestDraft(draft, vars);
  const curl = generateCurl(
    resolved.method,
    resolved.url,
    resolved.headers,
    resolved.body
  );
  const json = exportRequestAsJson(draft);

  const collectionJson = useMemo(() => {
    const collection = collections.find((c) => c.id === selectedCollectionId);
    if (!collection) return "";
    return JSON.stringify(
      exportCollectionBundle(collection, savedRequests),
      null,
      2
    );
  }, [selectedCollectionId, collections, savedRequests]);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setCollectionId("");
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Export</DialogTitle>
        </DialogHeader>
        <Tabs defaultValue="request">
          <TabsList className="w-full">
            <TabsTrigger value="request" className="flex-1">
              Current request
            </TabsTrigger>
            <TabsTrigger value="collection" className="flex-1">
              Collection JSON
            </TabsTrigger>
          </TabsList>
          <TabsContent value="request" className="mt-3 space-y-3">
            <div>
              <p className="mb-1 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
                cURL
              </p>
              <pre className="max-h-40 overflow-auto border border-border/60 bg-muted/20 p-2 font-mono text-xs whitespace-pre-wrap">
                {curl}
              </pre>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-2"
                onClick={async () => {
                  const ok = await copyToClipboard(curl);
                  toast[ok ? "success" : "error"](ok ? "cURL copied" : "Copy failed");
                }}
              >
                Copy cURL
              </Button>
            </div>
            <div>
              <p className="mb-1 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
                JSON
              </p>
              <pre className="max-h-40 overflow-auto border border-border/60 bg-muted/20 p-2 font-mono text-xs whitespace-pre-wrap">
                {json}
              </pre>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-2"
                onClick={async () => {
                  const ok = await copyToClipboard(json);
                  toast[ok ? "success" : "error"](ok ? "JSON copied" : "Copy failed");
                }}
              >
                Copy JSON
              </Button>
            </div>
          </TabsContent>
          <TabsContent value="collection" className="mt-3 space-y-3">
            <div className="flex flex-col gap-2">
              <Label>Collection</Label>
              <Select
                value={selectedCollectionId}
                onValueChange={(v) => v && setCollectionId(v)}
                items={collections.map((c) => ({
                  value: c.id,
                  label: c.name,
                }))}
              >
                <SelectTrigger className="w-full border border-border">
                  <SelectValue placeholder="Select collection" />
                </SelectTrigger>
                <SelectContent>
                  {collections.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <pre className="max-h-56 overflow-auto border border-border/60 bg-muted/20 p-2 font-mono text-xs whitespace-pre-wrap">
              {collectionJson || "Select a collection"}
            </pre>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!collectionJson}
              onClick={async () => {
                const ok = await copyToClipboard(collectionJson);
                toast[ok ? "success" : "error"](
                  ok ? "Collection JSON copied" : "Copy failed"
                );
              }}
            >
              Copy collection JSON
            </Button>
          </TabsContent>
        </Tabs>
        <DialogFooter>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** @deprecated use ImportDialog */
export function ImportCurlDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return <ImportDialog {...props} />;
}
