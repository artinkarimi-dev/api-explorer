"use client";

import {
  CodeIcon,
  DownloadSimpleIcon,
  FloppyDiskIcon,
  GearSixIcon,
  GithubLogoIcon,
  KeyboardIcon,
  MagnifyingGlassIcon,
  MoonIcon,
  PlusIcon,
  SidebarIcon,
  SunIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useExplorerStore } from "../store/explorer-store";

const NO_ENVIRONMENT = "__none__";

interface ExplorerToolbarProps {
  onNewRequest: () => void;
  onSave: () => void;
  onCodegen: () => void;
  onImport: () => void;
  onExport: () => void;
  onEnvironments: () => void;
  onCommand: () => void;
  onShortcuts: () => void;
  onToggleMobileSidebar: () => void;
}

export function ExplorerToolbar({
  onNewRequest,
  onSave,
  onCodegen,
  onImport,
  onExport,
  onEnvironments,
  onCommand,
  onShortcuts,
  onToggleMobileSidebar,
}: ExplorerToolbarProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const environments = useExplorerStore((s) => s.environments);
  const activeEnvironmentId = useExplorerStore((s) => s.activeEnvironmentId);
  const setActiveEnvironmentId = useExplorerStore(
    (s) => s.setActiveEnvironmentId,
  );
  const sidebarOpen = useExplorerStore((s) => s.sidebarOpen);
  const setSidebarOpen = useExplorerStore((s) => s.setSidebarOpen);
  const isDirty = useExplorerStore((s) => s.isDirty);
  const activeTabId = useExplorerStore((s) => s.activeTabId);
  const tabs = useExplorerStore((s) => s.tabs);
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const isDark = resolvedTheme === "dark";
  const subtitle = !activeTab
    ? "Empty workspace"
    : `${activeTab.title}${isDirty() ? " • Unsaved changes" : ""}`;

  const environmentItems = [
    { value: NO_ENVIRONMENT, label: "No environment" },
    ...environments.map((env) => ({
      value: env.id,
      label: env.name,
    })),
  ];

  return (
    <header className="flex flex-wrap items-center gap-2 border-b border-border bg-background px-3 py-2">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="lg:hidden"
          onClick={onToggleMobileSidebar}
          aria-label="Open sidebar">
          <SidebarIcon className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="hidden lg:inline-flex"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          aria-label="Toggle sidebar">
          <SidebarIcon className="size-4" />
        </Button>
        <div className="min-w-0">
          <h1 className="font-heading truncate text-sm font-semibold tracking-tight">
            API Explorer
          </h1>
          <p className="truncate text-[11px] text-muted-foreground">
            {subtitle}
          </p>
        </div>
        <a
          href="https://github.com/mohsen104"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden truncate text-[11px] text-muted-foreground transition-colors hover:text-foreground sm:inline"
          title="Mohsen Karimvand on GitHub">
          by Mohsen Karimvand
        </a>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button type="button" size="sm" onClick={onNewRequest}>
          <PlusIcon className="size-4" />
          <span className="hidden sm:inline">New Request</span>
        </Button>

        <Select
          value={activeEnvironmentId ?? NO_ENVIRONMENT}
          onValueChange={(value) => {
            if (!value || value === NO_ENVIRONMENT) {
              setActiveEnvironmentId(null);
              return;
            }
            setActiveEnvironmentId(value);
          }}
          items={environmentItems}>
          <SelectTrigger
            size="sm"
            className="h-9 w-[150px] border border-border py-0"
            aria-label="Environment">
            <SelectValue placeholder="No environment" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_ENVIRONMENT}>No environment</SelectItem>
            {environments.map((env) => (
              <SelectItem key={env.id} value={env.id}>
                {env.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={onEnvironments}
                aria-label="Manage environments">
                <GearSixIcon className="size-4" />
              </Button>
            }
          />
          <TooltipContent>Manage environments</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={onCommand}
                aria-label="Search">
                <MagnifyingGlassIcon className="size-4" />
              </Button>
            }
          />
          <TooltipContent>
            Search <Kbd>⌘</Kbd>
            <Kbd>K</Kbd>
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={onSave}
                aria-label="Save request">
                <FloppyDiskIcon className="size-4" />
              </Button>
            }
          />
          <TooltipContent>
            Save <Kbd>⌘</Kbd>
            <Kbd>S</Kbd>
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={onCodegen}
                aria-label="Generate code">
                <CodeIcon className="size-4" />
              </Button>
            }
          />
          <TooltipContent>Generate code</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={onImport}
                aria-label="Import">
                <UploadSimpleIcon className="size-4" />
              </Button>
            }
          />
          <TooltipContent>Import</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={onExport}
                aria-label="Export">
                <DownloadSimpleIcon className="size-4" />
              </Button>
            }
          />
          <TooltipContent>Export</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => setTheme(isDark ? "light" : "dark")}
                aria-label="Toggle theme">
                {isDark ? (
                  <SunIcon className="size-4" />
                ) : (
                  <MoonIcon className="size-4" />
                )}
              </Button>
            }
          />
          <TooltipContent>Toggle theme</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={onShortcuts}
                aria-label="Keyboard shortcuts">
                <KeyboardIcon className="size-4" />
              </Button>
            }
          />
          <TooltipContent>Shortcuts</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                nativeButton={false}
                render={
                  <a
                    href="https://github.com/mohsen104"
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
                variant="outline"
                size="icon-sm"
                aria-label="Mohsen Karimvand on GitHub">
                <GithubLogoIcon className="size-4" />
              </Button>
            }
          />
          <TooltipContent>Mohsen Karimvand · GitHub</TooltipContent>
        </Tooltip>
      </div>
    </header>
  );
}
