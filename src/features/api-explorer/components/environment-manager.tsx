"use client";

import { PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { EnvVariable } from "../types";
import { useExplorerStore } from "../store/explorer-store";
import { ConfirmDialog, PromptNameDialog } from "./confirm-dialogs";

const NO_ENVIRONMENT = "__none__";

type EnvDialog =
  | { type: "none" }
  | { type: "add" }
  | { type: "rename"; id: string; name: string }
  | { type: "delete"; id: string; name: string };

export function EnvironmentManagerDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const environments = useExplorerStore((s) => s.environments);
  const activeEnvironmentId = useExplorerStore((s) => s.activeEnvironmentId);
  const setActiveEnvironmentId = useExplorerStore((s) => s.setActiveEnvironmentId);
  const addEnvironment = useExplorerStore((s) => s.addEnvironment);
  const renameEnvironment = useExplorerStore((s) => s.renameEnvironment);
  const deleteEnvironment = useExplorerStore((s) => s.deleteEnvironment);
  const setEnvironmentVariables = useExplorerStore(
    (s) => s.setEnvironmentVariables
  );
  const [dialog, setDialog] = useState<EnvDialog>({ type: "none" });

  const active =
    environments.find((e) => e.id === activeEnvironmentId) ?? null;

  const updateVar = (id: string, patch: Partial<EnvVariable>) => {
    if (!active) return;
    setEnvironmentVariables(
      active.id,
      active.variables.map((v) => (v.id === id ? { ...v, ...patch } : v))
    );
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) setDialog({ type: "none" });
          onOpenChange(next);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Environments</DialogTitle>
          </DialogHeader>

          <div className="flex flex-wrap items-end gap-2">
            <div className="flex min-w-[200px] flex-1 flex-col gap-2">
              <Label>Active environment</Label>
              <Select
                value={active?.id ?? NO_ENVIRONMENT}
                onValueChange={(value) => {
                  if (!value || value === NO_ENVIRONMENT) {
                    setActiveEnvironmentId(null);
                    return;
                  }
                  setActiveEnvironmentId(value);
                }}
                items={[
                  { value: NO_ENVIRONMENT, label: "No environment" },
                  ...environments.map((env) => ({
                    value: env.id,
                    label: env.name,
                  })),
                ]}
              >
                <SelectTrigger className="w-full border-b-border">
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
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDialog({ type: "add" })}
            >
              Add
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!active}
              onClick={() => {
                if (!active) return;
                setDialog({ type: "rename", id: active.id, name: active.name });
              }}
            >
              Rename
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={!active}
              onClick={() => {
                if (!active) return;
                setDialog({ type: "delete", id: active.id, name: active.name });
              }}
            >
              Delete
            </Button>
          </div>

        {active ? (
          <div className="space-y-2">
            {active.variables.map((v) => (
              <EnvVarRow
                key={v.id}
                variable={v}
                onChange={(patch) => updateVar(v.id, patch)}
                onDelete={() =>
                  setEnvironmentVariables(
                    active.id,
                    active.variables.filter((x) => x.id !== v.id)
                  )
                }
              />
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setEnvironmentVariables(active.id, [
                  ...active.variables,
                  {
                    id: crypto.randomUUID(),
                    key: "",
                    value: "",
                    enabled: true,
                    sensitive: false,
                  },
                ])
              }
            >
              <PlusIcon className="size-4" />
              Add variable
            </Button>
            <p className="text-xs text-muted-foreground">
              Reference variables with {"{{name}}"} in URLs, headers, auth, and
              body.
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            No environment selected. Requests and collections work without one —
            use absolute URLs, or add an environment for {"{{variables}}"}.
          </p>
        )}

        <DialogFooter>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

      <PromptNameDialog
        open={dialog.type === "add"}
        onOpenChange={(next) => !next && setDialog({ type: "none" })}
        title="New environment"
        confirmLabel="Create"
        onConfirm={(name) => addEnvironment(name)}
      />
      <PromptNameDialog
        open={dialog.type === "rename"}
        onOpenChange={(next) => !next && setDialog({ type: "none" })}
        title="Rename environment"
        initialValue={dialog.type === "rename" ? dialog.name : ""}
        onConfirm={(name) => {
          if (dialog.type === "rename") renameEnvironment(dialog.id, name);
        }}
      />
      <ConfirmDialog
        open={dialog.type === "delete"}
        onOpenChange={(next) => !next && setDialog({ type: "none" })}
        title="Delete environment"
        description={
          dialog.type === "delete"
            ? `Delete environment “${dialog.name}”?`
            : ""
        }
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (dialog.type === "delete") deleteEnvironment(dialog.id);
        }}
      />
    </>
  );
}

function EnvVarRow({
  variable,
  onChange,
  onDelete,
}: {
  variable: EnvVariable;
  onChange: (patch: Partial<EnvVariable>) => void;
  onDelete: () => void;
}) {
  return (
    <div className="grid grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_36px] items-center gap-2">
      <Checkbox
        checked={variable.enabled}
        onCheckedChange={(checked) => onChange({ enabled: Boolean(checked) })}
        aria-label={`Enable ${variable.key || "variable"}`}
      />
      <Input
        value={variable.key}
        onChange={(e) => onChange({ key: e.target.value })}
        className="min-w-0 font-mono text-sm"
        placeholder="key"
        aria-label="Variable"
      />
      <Input
        value={variable.value}
        onChange={(e) => onChange({ value: e.target.value })}
        className="min-w-0 font-mono text-sm"
        placeholder="value"
        aria-label="Value"
      />
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        onClick={onDelete}
        aria-label="Delete variable"
      >
        <TrashIcon className="size-4" />
      </Button>
    </div>
  );
}
