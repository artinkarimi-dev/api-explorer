"use client";

import { useMemo } from "react";
import { CopyIcon, DownloadSimpleIcon, ShieldCheckIcon } from "@phosphor-icons/react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { createSharedCollectionBundle } from "../lib/collection-sharing";
import { copyToClipboard, downloadTextFile } from "../lib/json";
import { useExplorerStore } from "../store/explorer-store";

function toFilename(name: string): string {
  const safe = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `${safe || "collection"}.api-explorer.json`;
}

export function ShareCollectionDialog({ collectionId, open, onOpenChange }: { collectionId: string | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  const collections = useExplorerStore((state) => state.collections);
  const savedRequests = useExplorerStore((state) => state.savedRequests);
  const collection = collections.find((item) => item.id === collectionId) ?? null;
  const bundle = useMemo(() => collection ? createSharedCollectionBundle(collection, savedRequests) : null, [collection, savedRequests]);
  const json = useMemo(() => bundle ? JSON.stringify(bundle, null, 2) : "", [bundle]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-x-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Share collection{collection ? `: ${collection.name}` : ""}</DialogTitle>
        </DialogHeader>
        <Alert>
          <ShieldCheckIcon className="size-4" />
          <AlertTitle>Sensitive values are removed automatically</AlertTitle>
          <AlertDescription>
            Authorization credentials, cookies, common secret headers, query values, form fields, and JSON secret fields are cleared before sharing. Review the JSON before sending it.
          </AlertDescription>
        </Alert>
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-muted-foreground">{bundle?.requests.length ?? 0} requests included</span>
          <span className="font-medium">{bundle?.security.removedValues ?? 0} sensitive values removed</span>
        </div>
        <pre className="max-h-[45vh] overflow-auto border border-border/60 bg-muted/20 p-3 font-mono text-xs whitespace-pre-wrap break-all">{json || "Collection not found"}</pre>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="outline" disabled={!bundle} onClick={() => {
              if (!bundle || !collection) return;
              downloadTextFile(toFilename(collection.name), json, "application/json");
              toast.success("Shared collection downloaded");
            }}>
              <DownloadSimpleIcon className="size-4" />
              Download JSON
            </Button>
            <Button type="button" disabled={!json} onClick={async () => {
              const copied = await copyToClipboard(json);
              toast[copied ? "success" : "error"](copied ? "Share JSON copied" : "Copy failed");
            }}>
              <CopyIcon className="size-4" />
              Copy share JSON
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
