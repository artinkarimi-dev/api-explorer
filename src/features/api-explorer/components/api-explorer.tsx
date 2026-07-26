"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { useExplorerShortcuts } from "../hooks/use-explorer-shortcuts";
import { useExplorerStore } from "../store/explorer-store";
import type { MobileWorkspaceTab } from "../types";
import { CodegenDialog } from "./codegen-dialog";
import { CommandPalette } from "./command-palette";
import { EmptyWorkspace } from "./empty-workspace";
import { EnvironmentManagerDialog } from "./environment-manager";
import { ExplorerSidebar } from "./explorer-sidebar";
import { ExplorerToolbar } from "./explorer-toolbar";
import { ExportDialog, ImportDialog } from "./import-export-dialogs";
import { RequestPanel } from "./request-panel";
import { RequestTabsBar } from "./request-tabs-bar";
import { RequestUrlBar } from "./request-url-bar";
import { ResponsePanel } from "./response-panel";
import { SaveRequestDialog } from "./save-request-dialog";
import { ShortcutsHelpDialog } from "./shortcuts-help-dialog";

export function ApiExplorer() {
  const hydrated = useExplorerStore((s) => s.hydrated);
  const setHydrated = useExplorerStore((s) => s.setHydrated);
  const sidebarOpen = useExplorerStore((s) => s.sidebarOpen);
  const mobileWorkspaceTab = useExplorerStore((s) => s.mobileWorkspaceTab);
  const setMobileWorkspaceTab = useExplorerStore(
    (s) => s.setMobileWorkspaceTab,
  );
  const panelLayout = useExplorerStore((s) => s.panelLayout);
  const setPanelLayout = useExplorerStore((s) => s.setPanelLayout);
  const activeTabId = useExplorerStore((s) => s.activeTabId);
  const createNewTab = useExplorerStore((s) => s.createNewTab);

  const [saveOpen, setSaveOpen] = useState(false);
  const [codegenOpen, setCodegenOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [envOpen, setEnvOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const onSave = useCallback(() => {
    if (!useExplorerStore.getState().activeTabId) {
      createNewTab();
    }
    setSaveOpen(true);
  }, [createNewTab]);
  const onCommand = useCallback(() => setCommandOpen(true), []);
  const onSearch = useCallback(() => setCommandOpen(true), []);
  const onShortcuts = useCallback(() => setShortcutsOpen(true), []);
  const onNewRequest = useCallback(() => {
    createNewTab();
  }, [createNewTab]);

  useExplorerShortcuts({
    onSave,
    onSearch,
    onCommand,
    onShortcuts,
    onNewRequest,
  });

  useEffect(() => {
    const id = window.setTimeout(() => setHydrated(true), 0);
    return () => window.clearTimeout(id);
  }, [setHydrated]);

  if (!hydrated) {
    return (
      <div className="flex flex-1 items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div
            className="size-8 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-primary"
            aria-hidden
          />
          <p className="text-sm text-muted-foreground">Loading explorer…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh min-h-0 flex-col bg-background">
      <ExplorerToolbar
        onNewRequest={onNewRequest}
        onSave={onSave}
        onCodegen={() => {
          if (!useExplorerStore.getState().activeTabId) {
            createNewTab();
          }
          setCodegenOpen(true);
        }}
        onImport={() => setImportOpen(true)}
        onExport={() => {
          if (!useExplorerStore.getState().activeTabId) {
            toast.error("Create a request before exporting");
            return;
          }
          setExportOpen(true);
        }}
        onEnvironments={() => setEnvOpen(true)}
        onCommand={() => setCommandOpen(true)}
        onShortcuts={() => setShortcutsOpen(true)}
        onToggleMobileSidebar={() => setMobileSidebarOpen(true)}
      />

      <div className="flex min-h-0 flex-1">
        {sidebarOpen ? (
          <div className="hidden w-[280px] shrink-0 lg:block">
            <ExplorerSidebar className="h-full" />
          </div>
        ) : null}

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <RequestTabsBar />

          {activeTabId ? (
            <>
              <RequestUrlBar />

              <div className="hidden min-h-0 flex-1 md:flex">
                <ResizablePanelGroup
                  id="explorer-main"
                  orientation="horizontal"
                  className="min-h-0 flex-1"
                  defaultLayout={panelLayout}
                  onLayoutChanged={(layout) => {
                    setPanelLayout(layout);
                  }}>
                  <ResizablePanel id="request" defaultSize="50" minSize={30}>
                    <RequestPanel />
                  </ResizablePanel>
                  <ResizableHandle withHandle />
                  <ResizablePanel id="response" defaultSize="50" minSize={30}>
                    <ResponsePanel />
                  </ResizablePanel>
                </ResizablePanelGroup>
              </div>

              <div className="flex min-h-0 flex-1 flex-col md:hidden">
                <div className="border-b border-border px-3 py-2">
                  <Tabs
                    value={mobileWorkspaceTab}
                    onValueChange={(v) =>
                      setMobileWorkspaceTab(v as MobileWorkspaceTab)
                    }>
                    <TabsList className="w-full">
                      <TabsTrigger value="request" className="flex-1">
                        Request
                      </TabsTrigger>
                      <TabsTrigger value="response" className="flex-1">
                        Response
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>
                <div className="min-h-0 flex-1">
                  {mobileWorkspaceTab === "request" ? (
                    <RequestPanel />
                  ) : (
                    <ResponsePanel />
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="flex min-h-0 flex-1">
              <EmptyWorkspace onImport={() => setImportOpen(true)} />
            </div>
          )}
        </div>
      </div>

      <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
        <SheetContent side="left" className="w-[300px] p-0 sm:max-w-[300px]">
          <SheetHeader className="sr-only">
            <SheetTitle>Sidebar</SheetTitle>
          </SheetHeader>
          <ExplorerSidebar className="h-full border-r-0" />
        </SheetContent>
      </Sheet>

      <SaveRequestDialog open={saveOpen} onOpenChange={setSaveOpen} />
      <CodegenDialog open={codegenOpen} onOpenChange={setCodegenOpen} />
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} />
      <EnvironmentManagerDialog open={envOpen} onOpenChange={setEnvOpen} />
      <ShortcutsHelpDialog
        open={shortcutsOpen}
        onOpenChange={setShortcutsOpen}
      />
      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        onSave={onSave}
        onCodegen={() => {
          if (!useExplorerStore.getState().activeTabId) {
            createNewTab();
          }
          setCodegenOpen(true);
        }}
        onImport={() => setImportOpen(true)}
        onExport={() => {
          if (!useExplorerStore.getState().activeTabId) {
            toast.error("Create a request before exporting");
            return;
          }
          setExportOpen(true);
        }}
        onEnvironments={() => setEnvOpen(true)}
        onShortcuts={() => setShortcutsOpen(true)}
      />
    </div>
  );
}
