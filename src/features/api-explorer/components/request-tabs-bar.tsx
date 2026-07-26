"use client";

import { useState } from "react";
import { PlusIcon, XIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useExplorerStore } from "../store/explorer-store";
import { ConfirmDialog } from "./confirm-dialogs";
import { MethodBadge } from "./method-badge";

export function RequestTabsBar() {
  const tabs = useExplorerStore((s) => s.tabs);
  const activeTabId = useExplorerStore((s) => s.activeTabId);
  const setActiveTab = useExplorerStore((s) => s.setActiveTab);
  const createNewTab = useExplorerStore((s) => s.createNewTab);
  const closeTab = useExplorerStore((s) => s.closeTab);
  const isTabDirty = useExplorerStore((s) => s.isTabDirty);
  const renameTab = useExplorerStore((s) => s.renameTab);

  const [pendingCloseId, setPendingCloseId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  const requestClose = (id: string) => {
    if (isTabDirty(id)) {
      setPendingCloseId(id);
      return;
    }
    closeTab(id);
  };

  const commitRename = (id: string) => {
    renameTab(id, editValue);
    setEditingId(null);
  };

  return (
    <>
      <div className="flex min-h-10 items-stretch border-b border-border bg-muted/20">
        <div
          className="flex min-w-0 flex-1 items-stretch overflow-x-auto"
          role="tablist"
          aria-label="Request tabs"
        >
          {tabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            const dirty = isTabDirty(tab.id);
            return (
              <div
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                className={cn(
                  "group relative flex max-w-[200px] min-w-[120px] shrink-0 items-center gap-1.5 border-r border-border px-2 py-1.5 text-left text-xs transition-colors",
                  isActive
                    ? "bg-background text-foreground"
                    : "bg-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                )}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setActiveTab(tab.id);
                  }
                }}
              >
                <MethodBadge method={tab.draft.method} className="shrink-0" />
                {editingId === tab.id ? (
                  <input
                    className="min-w-0 flex-1 rounded border border-border bg-background px-1 py-0.5 text-xs outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    value={editValue}
                    autoFocus
                    aria-label="Rename tab"
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setEditValue(e.target.value)}
                    onBlur={() => commitRename(tab.id)}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === "Enter") {
                        commitRename(tab.id);
                      }
                      if (e.key === "Escape") {
                        setEditingId(null);
                      }
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    className="min-w-0 flex-1 truncate text-left font-medium"
                    title={tab.title}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setEditingId(tab.id);
                      setEditValue(tab.title);
                    }}
                  >
                    {dirty ? "• " : ""}
                    {tab.title}
                  </button>
                )}
                <button
                  type="button"
                  className={cn(
                    "inline-flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground",
                    isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                  )}
                  aria-label={`Close ${tab.title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    requestClose(tab.id);
                  }}
                >
                  <XIcon className="size-3" />
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center border-l border-border px-1">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => createNewTab()}
                  aria-label="New request"
                >
                  <PlusIcon className="size-4" />
                </Button>
              }
            />
            <TooltipContent>New request</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <ConfirmDialog
        open={pendingCloseId !== null}
        onOpenChange={(open) => {
          if (!open) setPendingCloseId(null);
        }}
        title="Discard unsaved changes?"
        description="This tab has unsaved changes. Closing it will discard those changes."
        confirmLabel="Discard"
        destructive
        onConfirm={() => {
          if (pendingCloseId) closeTab(pendingCloseId);
          setPendingCloseId(null);
        }}
      />
    </>
  );
}
