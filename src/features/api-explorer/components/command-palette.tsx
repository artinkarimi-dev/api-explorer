"use client";

import { useTheme } from "next-themes";
import { useMemo, useState } from "react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useExplorerStore } from "../store/explorer-store";
import { MethodBadge } from "./method-badge";

export function CommandPalette({
  open,
  onOpenChange,
  onSave,
  onCodegen,
  onImport,
  onExport,
  onEnvironments,
  onShortcuts,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave?: () => void;
  onCodegen?: () => void;
  onImport?: () => void;
  onExport?: () => void;
  onEnvironments?: () => void;
  onShortcuts?: () => void;
}) {
  const [query, setQuery] = useState("");
  const { theme, setTheme, resolvedTheme } = useTheme();
  const savedRequests = useExplorerStore((s) => s.savedRequests);
  const collections = useExplorerStore((s) => s.collections);
  const history = useExplorerStore((s) => s.history);
  const environments = useExplorerStore((s) => s.environments);
  const setActiveEnvironmentId = useExplorerStore((s) => s.setActiveEnvironmentId);
  const openSavedRequest = useExplorerStore((s) => s.openSavedRequest);
  const restoreHistoryItem = useExplorerStore((s) => s.restoreHistoryItem);
  const sendRequest = useExplorerStore((s) => s.sendRequest);
  const clearRequest = useExplorerStore((s) => s.clearRequest);
  const createNewTab = useExplorerStore((s) => s.createNewTab);
  const setSidebarTab = useExplorerStore((s) => s.setSidebarTab);
  const setSidebarOpen = useExplorerStore((s) => s.setSidebarOpen);

  const q = query.trim().toLowerCase();

  const filteredSaved = useMemo(() => {
    return savedRequests.filter((r) => {
      if (!q) return true;
      const col = collections.find((c) => c.id === r.collectionId)?.name ?? "";
      return (
        r.name.toLowerCase().includes(q) ||
        r.draft.url.toLowerCase().includes(q) ||
        r.draft.method.toLowerCase().includes(q) ||
        col.toLowerCase().includes(q)
      );
    });
  }, [savedRequests, collections, q]);

  const filteredHistory = useMemo(() => {
    return history
      .filter((h) => {
        if (!q) return true;
        return (
          h.url.toLowerCase().includes(q) ||
          h.method.toLowerCase().includes(q)
        );
      })
      .slice(0, 12);
  }, [history, q]);

  const filteredCollections = useMemo(() => {
    return collections.filter((c) => !q || c.name.toLowerCase().includes(q));
  }, [collections, q]);

  const close = () => {
    onOpenChange(false);
    setQuery("");
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setQuery("");
        onOpenChange(next);
      }}
    >
      <DialogContent className="overflow-hidden p-0 sm:max-w-xl">
        <DialogHeader className="sr-only">
          <DialogTitle>Command palette</DialogTitle>
        </DialogHeader>
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search requests, collections…"
            value={query}
            onValueChange={setQuery}
          />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup heading="Actions">
              <CommandItem
                onSelect={() => {
                  createNewTab();
                  close();
                }}
              >
                New request
              </CommandItem>
              <CommandItem
                onSelect={() => {
                  void sendRequest();
                  close();
                }}
              >
                Send request
              </CommandItem>
              <CommandItem
                onSelect={() => {
                  onSave?.();
                  close();
                }}
              >
                Save request
              </CommandItem>
              <CommandItem
                onSelect={() => {
                  clearRequest();
                  close();
                }}
              >
                Clear request
              </CommandItem>
              <CommandItem
                onSelect={() => {
                  onCodegen?.();
                  close();
                }}
              >
                Generate code
              </CommandItem>
              <CommandItem
                onSelect={() => {
                  onImport?.();
                  close();
                }}
              >
                Import
              </CommandItem>
              <CommandItem
                onSelect={() => {
                  onExport?.();
                  close();
                }}
              >
                Export
              </CommandItem>
              <CommandItem
                onSelect={() => {
                  onEnvironments?.();
                  close();
                }}
              >
                Manage environments
              </CommandItem>
              <CommandItem
                onSelect={() => {
                  onShortcuts?.();
                  close();
                }}
              >
                Keyboard shortcuts
              </CommandItem>
              <CommandItem
                onSelect={() => {
                  setTheme(
                    resolvedTheme === "dark" || theme === "dark" ? "light" : "dark"
                  );
                  close();
                }}
              >
                Toggle theme
              </CommandItem>
              <CommandItem
                onSelect={() => {
                  setSidebarOpen(true);
                  setSidebarTab("history");
                  close();
                }}
              >
                Open history
              </CommandItem>
              <CommandItem
                onSelect={() => {
                  setSidebarOpen(true);
                  setSidebarTab("collections");
                  close();
                }}
              >
                Open collections
              </CommandItem>
              <CommandItem
                onSelect={() => {
                  document.getElementById("request-url-input")?.focus();
                  close();
                }}
              >
                Focus URL
              </CommandItem>
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup heading="Environments">
              <CommandItem
                onSelect={() => {
                  setActiveEnvironmentId(null);
                  close();
                }}
              >
                No environment
              </CommandItem>
              {environments.map((env) => (
                <CommandItem
                  key={env.id}
                  onSelect={() => {
                    setActiveEnvironmentId(env.id);
                    close();
                  }}
                >
                  Switch to {env.name}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup heading="Collections">
              {filteredCollections.map((c) => (
                <CommandItem
                  key={c.id}
                  onSelect={() => {
                    setSidebarOpen(true);
                    setSidebarTab("collections");
                    close();
                  }}
                >
                  {c.name}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup heading="Saved requests">
              {filteredSaved.length === 0 ? (
                <CommandItem disabled>No saved requests</CommandItem>
              ) : (
                filteredSaved.map((r) => {
                  const col =
                    collections.find((c) => c.id === r.collectionId)?.name ??
                    "—";
                  return (
                    <CommandItem
                      key={r.id}
                      value={`${r.name} ${r.draft.url}`}
                      onSelect={() => {
                        openSavedRequest(r.id);
                        close();
                      }}
                    >
                      <MethodBadge method={r.draft.method} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm">{r.name}</div>
                        <div className="truncate font-mono text-[11px] text-muted-foreground">
                          {r.draft.url}
                        </div>
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {col}
                      </span>
                    </CommandItem>
                  );
                })
              )}
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup heading="History">
              {filteredHistory.length === 0 ? (
                <CommandItem disabled>No history</CommandItem>
              ) : (
                filteredHistory.map((h) => (
                  <CommandItem
                    key={h.id}
                    value={`${h.method} ${h.url}`}
                    onSelect={() => {
                      restoreHistoryItem(h.id);
                      close();
                    }}
                  >
                    <MethodBadge method={h.method} />
                    <div className="min-w-0 flex-1 truncate font-mono text-xs">
                      {h.url}
                    </div>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {h.status ?? "—"}
                    </span>
                  </CommandItem>
                ))
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
