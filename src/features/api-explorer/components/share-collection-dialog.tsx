"use client";

import {
  CopyIcon,
  DownloadSimpleIcon,
  ShieldCheckIcon,
} from "@phosphor-icons/react";
import { useMemo } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  createSharedCollectionBundle,
  createSharedCollectionFilename,
  MAX_SHARED_COLLECTION_BYTES,
} from "../lib/collection-sharing";
import { copyToClipboard, downloadTextFile } from "../lib/json";
import { useExplorerStore } from "../store/explorer-store";

export function ShareCollectionDialog({
  collectionId,
  open,
  onOpenChange,
}: {
  collectionId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const collections = useExplorerStore((state) => state.collections);
  const savedRequests = useExplorerStore((state) => state.savedRequests);
  const collection = collections.find((item) => item.id === collectionId) ?? null;
  const bundle = useMemo(
    () =>
      collection
        ? createSharedCollectionBundle(collection, savedRequests)
        : null,
    [collection, savedRequests]
  );
  const json = useMemo(
    () => (bundle ? JSON.stringify(bundle, null, 2) : ""),
    [bundle]
  );
  const byteSize = useMemo(
    () => (json ? new TextEncoder().encode(json).length : 0),
    [json]
  );
  const tooLarge = byteSize > MAX_SHARED_COLLECTION_BYTES;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-x-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            Share collection{collection ? `: ${collection.name}` : ""}
          </DialogTitle>
        </DialogHeader>
        <Alert>
          <ShieldCheckIcon className="size-4" />
          <AlertTitle>Common sensitive values are removed</AlertTitle>
          <AlertDescription>
            Credentials, cookies, known secret fields, and direct token values are
            cleared while reusable environment placeholders such as {" "}
            <code className="font-mono">{"{{accessToken}}"}</code> are preserved.
            Review the generated JSON before sharing it.
          </AlertDescription>
        </Alert>
        <div className="flex flex-col gap-1 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <span className="text-muted-foreground">
            {bundle?.requests.length ?? 0} requests included
          </span>
          <span className="font-medium">
            {bundle?.security.removedValues ?? 0} sensitive values removed
          </span>
        </div>
        {tooLarge ? (
          <p className="text-sm text-destructive">
            This collection exceeds the 5 MB sharing limit. Remove large request
            bodies or split it into smaller collections before sharing.
          </p>
        ) : null}
        <pre className="max-h-[45vh] overflow-auto border border-border/60 bg-muted/20 p-3 font-mono text-xs whitespace-pre-wrap break-all">
          {tooLarge
            ? "Preview unavailable because this collection exceeds the sharing limit."
            : json || "Collection not found"}
        </pre>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              disabled={!bundle || !collection || tooLarge}
              onClick={() => {
                if (!bundle || !collection) return;
                downloadTextFile(
                  createSharedCollectionFilename(collection.name),
                  json,
                  "application/json"
                );
                toast.success("Shared collection downloaded");
              }}
            >
              <DownloadSimpleIcon className="size-4" />
              Download JSON
            </Button>
            <Button
              type="button"
              disabled={!json || tooLarge}
              onClick={async () => {
                const copied = await copyToClipboard(json);
                toast[copied ? "success" : "error"](
                  copied ? "Share JSON copied" : "Copy failed"
                );
              }}
            >
              <CopyIcon className="size-4" />
              Copy share JSON
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
