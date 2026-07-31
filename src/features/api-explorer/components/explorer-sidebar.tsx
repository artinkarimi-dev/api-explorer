"use client";

import {
  FolderPlusIcon,
  PencilSimpleIcon,
  PlayIcon,
  TrashIcon,
  ArrowsLeftRightIcon,
  StarIcon,
  ShareNetworkIcon,
} from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { formatDuration } from "../lib/url";
import { useExplorerStore } from "../store/explorer-store";
import type { SavedRequest, SidebarTab } from "../types";
import {
  ConfirmDialog,
  PromptNameDialog,
  SelectOptionDialog,
} from "./confirm-dialogs";
import { MethodBadge, statusTone } from "./method-badge";
import { ShareCollectionDialog } from "./share-collection-dialog";

type DialogState =
  | { type: "none" }
  | { type: "new-collection" }
  | { type: "rename-collection"; id: string; name: string }
  | { type: "delete-collection"; id: string; name: string }
  | { type: "share-collection"; id: string }
  | { type: "move-request"; id: string; collectionId: string }
  | { type: "clear-history" };

export function ExplorerSidebar({ className }: { className?: string }) {
  const sidebarTab = useExplorerStore((s) => s.sidebarTab);
  const setSidebarTab = useExplorerStore((s) => s.setSidebarTab);
  const collections = useExplorerStore((s) => s.collections);
  const savedRequests = useExplorerStore((s) => s.savedRequests);
  const history = useExplorerStore((s) => s.history);
  const activeSavedRequestId = useExplorerStore((s) => s.activeSavedRequestId);
  const openSavedRequest = useExplorerStore((s) => s.openSavedRequest);
  const runSavedRequest = useExplorerStore((s) => s.runSavedRequest);
  const deleteSavedRequest = useExplorerStore((s) => s.deleteSavedRequest);
  const updateSavedRequest = useExplorerStore((s) => s.updateSavedRequest);
  const toggleFavorite = useExplorerStore((s) => s.toggleFavorite);
  const addCollection = useExplorerStore((s) => s.addCollection);
  const renameCollection = useExplorerStore((s) => s.renameCollection);
  const deleteCollection = useExplorerStore((s) => s.deleteCollection);
  const restoreHistoryItem = useExplorerStore((s) => s.restoreHistoryItem);
  const rerunHistoryItem = useExplorerStore((s) => s.rerunHistoryItem);
  const deleteHistoryItem = useExplorerStore((s) => s.deleteHistoryItem);
  const clearHistory = useExplorerStore((s) => s.clearHistory);

  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [filter, setFilter] = useState("");
  const [dialog, setDialog] = useState<DialogState>({ type: "none" });

  const sortedCollections = useMemo(
    () => [...collections].sort((a, b) => a.order - b.order),
    [collections]
  );

  const favorites = useMemo(
    () =>
      savedRequests
        .filter((r) => r.isFavorite)
        .sort((a, b) => (b.lastUsedAt ?? b.updatedAt) - (a.lastUsedAt ?? a.updatedAt)),
    [savedRequests]
  );

  const recent = useMemo(
    () =>
      [...savedRequests]
        .filter((r) => r.lastUsedAt)
        .sort((a, b) => (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0))
        .slice(0, 8),
    [savedRequests]
  );

  const q = filter.trim().toLowerCase();
  const matchesFilter = (req: SavedRequest) => {
    if (!q) return true;
    return (
      req.name.toLowerCase().includes(q) ||
      req.draft.url.toLowerCase().includes(q) ||
      req.draft.method.toLowerCase().includes(q)
    );
  };

  const moveOptions = useMemo(
    () =>
      sortedCollections.map((col) => ({
        value: col.id,
        label: col.name,
      })),
    [sortedCollections]
  );

  return (
    <aside
      className={cn(
        "flex h-full min-h-0 w-full flex-col border-r border-border bg-sidebar text-sidebar-foreground",
        className
      )}
    >
      <Tabs
        value={sidebarTab}
        onValueChange={(v) => setSidebarTab(v as SidebarTab)}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="border-b border-sidebar-border px-2 pt-2">
          <TabsList className="w-full">
            <TabsTrigger value="collections" className="flex-1">
              Collections
            </TabsTrigger>
            <TabsTrigger value="history" className="flex-1">
              History
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="collections" className="mt-0 flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-sidebar-border px-3 py-2">
            <Input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter…"
              className="h-8 text-xs"
              aria-label="Filter saved requests"
            />
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => setDialog({ type: "new-collection" })}
            >
              <FolderPlusIcon className="size-3.5" />
              New
            </Button>
          </div>
          <ScrollArea className="min-h-0 flex-1">
            <div className="space-y-3 p-2">
              {favorites.length > 0 ? (
                <section>
                  <p className="px-2 py-1 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
                    Favorites
                  </p>
                  <ul className="space-y-0.5">
                    {favorites.filter(matchesFilter).map((req) => (
                      <RequestRow
                        key={`fav-${req.id}`}
                        rowKey={`fav-${req.id}`}
                        req={req}
                        active={activeSavedRequestId === req.id}
                        renamingKey={renamingKey}
                        renameValue={renameValue}
                        setRenamingKey={setRenamingKey}
                        setRenameValue={setRenameValue}
                        onOpen={() => openSavedRequest(req.id)}
                        onRun={() => void runSavedRequest(req.id)}
                        onRenameSave={(name) =>
                          updateSavedRequest(req.id, { name })
                        }
                        onToggleFavorite={() => toggleFavorite(req.id)}
                        onMove={() =>
                          setDialog({
                            type: "move-request",
                            id: req.id,
                            collectionId: req.collectionId,
                          })
                        }
                        onDelete={() => deleteSavedRequest(req.id)}
                      />
                    ))}
                  </ul>
                </section>
              ) : null}

              {recent.length > 0 ? (
                <section>
                  <p className="px-2 py-1 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
                    Recent
                  </p>
                  <ul className="space-y-0.5">
                    {recent.filter(matchesFilter).map((req) => (
                      <RequestRow
                        key={`recent-${req.id}`}
                        rowKey={`recent-${req.id}`}
                        req={req}
                        active={activeSavedRequestId === req.id}
                        renamingKey={renamingKey}
                        renameValue={renameValue}
                        setRenamingKey={setRenamingKey}
                        setRenameValue={setRenameValue}
                        onOpen={() => openSavedRequest(req.id)}
                        onRun={() => void runSavedRequest(req.id)}
                        onRenameSave={(name) =>
                          updateSavedRequest(req.id, { name })
                        }
                        onToggleFavorite={() => toggleFavorite(req.id)}
                        onMove={() =>
                          setDialog({
                            type: "move-request",
                            id: req.id,
                            collectionId: req.collectionId,
                          })
                        }
                        onDelete={() => deleteSavedRequest(req.id)}
                      />
                    ))}
                  </ul>
                </section>
              ) : null}

              {sortedCollections.length === 0 ? (
                <EmptyState
                  title="No collections"
                  description="Create a collection to organize saved requests, or start with New Request."
                />
              ) : (
                sortedCollections.map((col) => {
                  const items = savedRequests.filter(
                    (r) => r.collectionId === col.id && matchesFilter(r)
                  );
                  const total = savedRequests.filter(
                    (r) => r.collectionId === col.id
                  ).length;

                  return (
                    <Collapsible key={col.id} defaultOpen>
                      <div className="group flex items-center gap-1 rounded-none px-1 hover:bg-sidebar-accent">
                        <CollapsibleTrigger className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left text-sm font-medium">
                          <span className="truncate">{col.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {total}
                          </span>
                        </CollapsibleTrigger>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          className="opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
                          aria-label="Share collection"
                          onClick={() =>
                            setDialog({
                              type: "share-collection",
                              id: col.id,
                            })
                          }
                        >
                          <ShareNetworkIcon className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          className="opacity-0 group-hover:opacity-100"
                          aria-label="Rename collection"
                          onClick={() =>
                            setDialog({
                              type: "rename-collection",
                              id: col.id,
                              name: col.name,
                            })
                          }
                        >
                          <PencilSimpleIcon className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          className="opacity-0 group-hover:opacity-100"
                          aria-label="Delete collection"
                          onClick={() =>
                            setDialog({
                              type: "delete-collection",
                              id: col.id,
                              name: col.name,
                            })
                          }
                        >
                          <TrashIcon className="size-3.5" />
                        </Button>
                      </div>
                      <CollapsibleContent>
                        <div className="mb-2 ml-2 space-y-1 border-l border-sidebar-border pl-2">
                          {items.length === 0 ? (
                            <p className="px-2 py-1.5 text-xs text-muted-foreground">
                              Empty collection
                            </p>
                          ) : (
                            <ul className="space-y-0.5">
                              {items.map((req) => (
                                <RequestRow
                                  key={req.id}
                                  rowKey={`col-${col.id}-${req.id}`}
                                  req={req}
                                  active={activeSavedRequestId === req.id}
                                  renamingKey={renamingKey}
                                  renameValue={renameValue}
                                  setRenamingKey={setRenamingKey}
                                  setRenameValue={setRenameValue}
                                  onOpen={() => openSavedRequest(req.id)}
                                  onRun={() => void runSavedRequest(req.id)}
                                  onRenameSave={(name) =>
                                    updateSavedRequest(req.id, { name })
                                  }
                                  onToggleFavorite={() =>
                                    toggleFavorite(req.id)
                                  }
                                  onMove={() =>
                                    setDialog({
                                      type: "move-request",
                                      id: req.id,
                                      collectionId: req.collectionId,
                                    })
                                  }
                                  onDelete={() => deleteSavedRequest(req.id)}
                                />
                              ))}
                            </ul>
                          )}
                        </div>
                      </CollapsibleContent>
                    </Collapsible>
                  );
                })
              )}
            </div>
          </ScrollArea>
        </TabsContent>

        <TabsContent value="history" className="mt-0 flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-sidebar-border px-3 py-2">
            <p className="text-xs text-muted-foreground">{history.length} items</p>
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={history.length === 0}
              onClick={() => setDialog({ type: "clear-history" })}
            >
              Clear
            </Button>
          </div>
          <ScrollArea className="min-h-0 flex-1">
            <div className="space-y-1 p-2">
              {history.length === 0 ? (
                <EmptyState
                  title="No history"
                  description="Sent requests will appear here."
                />
              ) : (
                history.map((item) => (
                  <div
                    key={item.id}
                    className="group flex items-start gap-1 rounded-none px-1 py-1.5 hover:bg-sidebar-accent"
                  >
                    <button
                      type="button"
                      className="min-w-0 flex-1 px-1 text-left"
                      onClick={() => restoreHistoryItem(item.id)}
                    >
                      <div className="flex items-center gap-2">
                        <MethodBadge method={item.method} />
                        <span
                          className={cn(
                            "font-mono text-xs font-semibold",
                            statusTone(item.status)
                          )}
                        >
                          {item.status ?? "—"}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {formatDuration(item.timeMs)}
                        </span>
                      </div>
                      <p className="mt-1 truncate font-mono text-xs text-muted-foreground">
                        {item.url}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {new Date(item.timestamp).toLocaleString()}
                      </p>
                    </button>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      className="opacity-0 group-hover:opacity-100"
                      aria-label="Re-run"
                      onClick={() => void rerunHistoryItem(item.id)}
                    >
                      <PlayIcon className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      className="opacity-0 group-hover:opacity-100"
                      aria-label="Delete history item"
                      onClick={() => deleteHistoryItem(item.id)}
                    >
                      <TrashIcon className="size-3.5" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </TabsContent>
      </Tabs>

      <ShareCollectionDialog
        collectionId={dialog.type === "share-collection" ? dialog.id : null}
        open={dialog.type === "share-collection"}
        onOpenChange={(open) => !open && setDialog({ type: "none" })}
      />
      <PromptNameDialog
        open={dialog.type === "new-collection"}
        onOpenChange={(open) => !open && setDialog({ type: "none" })}
        title="New collection"
        confirmLabel="Create"
        onConfirm={(name) => addCollection(name)}
      />
      <PromptNameDialog
        open={dialog.type === "rename-collection"}
        onOpenChange={(open) => !open && setDialog({ type: "none" })}
        title="Rename collection"
        initialValue={dialog.type === "rename-collection" ? dialog.name : ""}
        onConfirm={(name) => {
          if (dialog.type === "rename-collection") {
            renameCollection(dialog.id, name);
          }
        }}
      />
      <ConfirmDialog
        open={dialog.type === "delete-collection"}
        onOpenChange={(open) => !open && setDialog({ type: "none" })}
        title="Delete collection"
        description={
          dialog.type === "delete-collection"
            ? `Delete “${dialog.name}” and all of its requests?`
            : ""
        }
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (dialog.type === "delete-collection") {
            deleteCollection(dialog.id);
          }
        }}
      />
      <SelectOptionDialog
        open={dialog.type === "move-request"}
        onOpenChange={(open) => !open && setDialog({ type: "none" })}
        title="Move request"
        label="Collection"
        options={moveOptions}
        initialValue={
          dialog.type === "move-request" ? dialog.collectionId : undefined
        }
        onConfirm={(value) => {
          if (dialog.type !== "move-request") return;
          updateSavedRequest(dialog.id, { collectionId: value });
        }}
      />
      <ConfirmDialog
        open={dialog.type === "clear-history"}
        onOpenChange={(open) => !open && setDialog({ type: "none" })}
        title="Clear history"
        description="Remove all history items? This cannot be undone."
        confirmLabel="Clear"
        destructive
        onConfirm={() => clearHistory()}
      />
    </aside>
  );
}

function RequestRow({
  rowKey,
  req,
  active,
  renamingKey,
  renameValue,
  setRenamingKey,
  setRenameValue,
  onOpen,
  onRun,
  onRenameSave,
  onToggleFavorite,
  onMove,
  onDelete,
}: {
  rowKey: string;
  req: SavedRequest;
  active: boolean;
  renamingKey: string | null;
  renameValue: string;
  setRenamingKey: (key: string | null) => void;
  setRenameValue: (v: string) => void;
  onOpen: () => void;
  onRun: () => void;
  onRenameSave: (name: string) => void;
  onToggleFavorite: () => void;
  onMove: () => void;
  onDelete: () => void;
}) {
  const isRenaming = renamingKey === rowKey;

  return (
    <li>
      <div
        className={cn(
          "group/item relative flex items-center gap-1 rounded-none px-1 py-1 hover:bg-sidebar-accent",
          active && "bg-sidebar-accent"
        )}
      >
        {isRenaming ? (
          <>
            <MethodBadge method={req.draft.method} className="ms-1 shrink-0" />
            <Input
              value={renameValue}
              className="h-7 min-w-0 flex-1 text-xs"
              autoFocus
              aria-label="Rename request"
              onChange={(e) => setRenameValue(e.target.value)}
              onBlur={() => {
                if (renameValue.trim()) onRenameSave(renameValue.trim());
                setRenamingKey(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  (e.target as HTMLInputElement).blur();
                }
                if (e.key === "Escape") {
                  setRenamingKey(null);
                }
              }}
            />
          </>
        ) : (
          <button
            type="button"
            className={cn(
              "flex min-w-0 flex-1 items-center gap-2 px-1 text-left",
              req.isFavorite && "pe-7",
              "group-hover/item:pe-36"
            )}
            onClick={onOpen}
          >
            <MethodBadge method={req.draft.method} className="shrink-0" />
            <span className="min-w-0 flex-1 truncate text-sm">{req.name}</span>
          </button>
        )}
        {!isRenaming && req.isFavorite ? (
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            className="absolute end-1 top-1/2 z-10 -translate-y-1/2 text-amber-500 group-hover/item:invisible"
            aria-label="Unfavorite"
            onClick={onToggleFavorite}
          >
            <StarIcon className="size-3.5" weight="fill" />
          </Button>
        ) : null}
        {!isRenaming ? (
          <div
            className={cn(
              "pointer-events-none absolute end-1 top-1/2 z-20 flex -translate-y-1/2 items-center",
              "bg-sidebar-accent opacity-0 transition-opacity",
              "group-hover/item:pointer-events-auto group-hover/item:opacity-100"
            )}
          >
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              className={cn(req.isFavorite && "text-amber-500")}
              aria-label={req.isFavorite ? "Unfavorite" : "Favorite"}
              onClick={onToggleFavorite}
            >
              <StarIcon
                className="size-3.5"
                weight={req.isFavorite ? "fill" : "regular"}
              />
            </Button>
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              aria-label="Run request"
              onClick={onRun}
            >
              <PlayIcon className="size-3.5" />
            </Button>
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              aria-label="Rename request"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.stopPropagation();
                setRenamingKey(rowKey);
                setRenameValue(req.name);
              }}
            >
              <PencilSimpleIcon className="size-3.5" />
            </Button>
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              aria-label="Move request"
              onClick={onMove}
            >
              <ArrowsLeftRightIcon className="size-3.5" />
            </Button>
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              aria-label="Delete request"
              onClick={onDelete}
            >
              <TrashIcon className="size-3.5" />
            </Button>
          </div>
        ) : null}
      </div>
    </li>
  );
}

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="px-3 py-8 text-center">
      <p className="text-sm font-medium">{title}</p>
      <p className="mt-1 text-xs text-muted-foreground">{description}</p>
    </div>
  );
}
