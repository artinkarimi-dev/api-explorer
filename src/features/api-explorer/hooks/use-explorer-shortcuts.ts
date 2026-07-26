"use client";

import { useEffect } from "react";
import { useExplorerStore } from "../store/explorer-store";

export function useExplorerShortcuts(handlers: {
  onSave: () => void;
  onSearch: () => void;
  onCommand: () => void;
  onShortcuts?: () => void;
  onNewRequest?: () => void;
}) {
  const sendRequest = useExplorerStore((s) => s.sendRequest);
  const clearRequest = useExplorerStore((s) => s.clearRequest);
  const clearResponse = useExplorerStore((s) => s.clearResponse);
  const setSidebarOpen = useExplorerStore((s) => s.setSidebarOpen);
  const setSidebarTab = useExplorerStore((s) => s.setSidebarTab);
  const requestStatus = useExplorerStore((s) => s.requestStatus);
  const cancelRequest = useExplorerStore((s) => s.cancelRequest);
  const activeTabId = useExplorerStore((s) => s.activeTabId);

  const { onSave, onSearch, onCommand, onShortcuts, onNewRequest } = handlers;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey;
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (meta && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onCommand();
        return;
      }

      if (meta && e.key.toLowerCase() === "f" && e.shiftKey) {
        e.preventDefault();
        onSearch();
        return;
      }

      if (meta && e.shiftKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        onNewRequest?.();
        return;
      }

      if (meta && e.key === "Enter") {
        e.preventDefault();
        if (!activeTabId) {
          onNewRequest?.();
          return;
        }
        if (requestStatus === "loading") {
          cancelRequest();
        } else {
          void sendRequest();
        }
        return;
      }

      if (meta && e.key.toLowerCase() === "s") {
        e.preventDefault();
        onSave();
        return;
      }

      if (meta && e.shiftKey && (e.key === "Backspace" || e.key === "Delete")) {
        if (!activeTabId) return;
        e.preventDefault();
        clearRequest();
        clearResponse();
        return;
      }

      if (meta && e.key.toLowerCase() === "l" && !typing) {
        if (!activeTabId) return;
        e.preventDefault();
        document.getElementById("request-url-input")?.focus();
        return;
      }

      if (meta && e.key.toLowerCase() === "h" && !typing) {
        e.preventDefault();
        setSidebarOpen(true);
        setSidebarTab("history");
        return;
      }

      if (meta && e.key.toLowerCase() === "b" && !typing) {
        e.preventDefault();
        setSidebarOpen(true);
        setSidebarTab("collections");
        return;
      }

      if (e.key === "?" && !typing && !meta) {
        e.preventDefault();
        onShortcuts?.();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    onSave,
    onSearch,
    onCommand,
    onShortcuts,
    onNewRequest,
    sendRequest,
    clearRequest,
    clearResponse,
    setSidebarOpen,
    setSidebarTab,
    requestStatus,
    cancelRequest,
    activeTabId,
  ]);
}
