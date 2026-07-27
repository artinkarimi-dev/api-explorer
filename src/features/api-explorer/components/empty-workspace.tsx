"use client";

import { PlusIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { useExplorerStore } from "../store/explorer-store";

export function EmptyWorkspace({
  onImport,
}: {
  onImport: () => void;
}) {
  const createNewTab = useExplorerStore((s) => s.createNewTab);

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 py-12 text-center">
      <div className="max-w-md space-y-2">
        <h2 className="font-heading text-lg font-semibold tracking-tight">
          Your workspace is empty
        </h2>
        <p className="text-sm text-muted-foreground">
          Create a new request to start testing an API, or import a collection,
          OpenAPI / Swagger / AsyncAPI spec, or cURL command.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button type="button" onClick={() => createNewTab()}>
          <PlusIcon className="size-4" />
          Create New Request
        </Button>
        <Button type="button" variant="outline" onClick={onImport}>
          <UploadSimpleIcon className="size-4" />
          Import
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        by{" "}
        <a
          href="https://github.com/mohsen104"
          target="_blank"
          rel="noopener noreferrer"
          className="underline-offset-2 transition-colors hover:text-foreground hover:underline">
          Mohsen Karimvand
        </a>
      </p>
    </div>
  );
}
