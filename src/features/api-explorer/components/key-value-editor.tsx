"use client";

import { PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import type { KeyValueRow } from "../types";
import { createEmptyKeyValueRow } from "../types";

const COMMON_HEADERS = [
  "Accept",
  "Accept-Language",
  "Authorization",
  "Cache-Control",
  "Content-Type",
  "Cookie",
  "Origin",
  "Referer",
  "User-Agent",
  "X-Api-Key",
  "X-Request-Id",
];

interface KeyValueEditorProps {
  rows: KeyValueRow[];
  onChange: (rows: KeyValueRow[]) => void;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
  suggestHeaders?: boolean;
  emptyLabel?: string;
  showDescription?: boolean;
}

export function KeyValueEditor({
  rows,
  onChange,
  keyPlaceholder = "Key",
  valuePlaceholder = "Value",
  suggestHeaders = false,
  emptyLabel = "No items yet",
  showDescription = false,
}: KeyValueEditorProps) {
  const updateRow = (id: string, patch: Partial<KeyValueRow>) => {
    onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRow = (id: string) => {
    const next = rows.filter((r) => r.id !== id);
    onChange(next.length ? next : [createEmptyKeyValueRow()]);
  };

  const addRow = () => {
    onChange([...rows, createEmptyKeyValueRow()]);
  };

  const hasContent = rows.some((r) => r.key || r.value);
  const listId = "common-http-headers";
  const gridClass = showDescription
    ? "grid-cols-[28px_1fr_1fr_1fr_36px]"
    : "grid-cols-[28px_1fr_1fr_36px]";

  return (
    <div className="flex flex-col gap-2">
      <div
        className={`grid ${gridClass} gap-2 px-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase`}
      >
        <span className="sr-only">Enabled</span>
        <span>Key</span>
        <span>Value</span>
        {showDescription ? <span>Description</span> : null}
        <span className="sr-only">Delete</span>
      </div>
      {!hasContent && rows.length <= 1 && !rows[0]?.key && !rows[0]?.value ? (
        <p className="px-1 py-3 text-sm text-muted-foreground">{emptyLabel}</p>
      ) : null}
      {suggestHeaders ? (
        <datalist id={listId}>
          {COMMON_HEADERS.map((h) => (
            <option key={h} value={h} />
          ))}
        </datalist>
      ) : null}
      {rows.map((row) => (
        <div key={row.id} className={`grid ${gridClass} items-center gap-2`}>
          <Checkbox
            checked={row.enabled}
            onCheckedChange={(checked) =>
              updateRow(row.id, { enabled: Boolean(checked) })
            }
            aria-label={`Enable ${row.key || "row"}`}
          />
          <Input
            value={row.key}
            placeholder={keyPlaceholder}
            onChange={(e) => updateRow(row.id, { key: e.target.value })}
            disabled={!row.enabled}
            className="font-mono text-sm"
            list={suggestHeaders ? listId : undefined}
            autoComplete="off"
          />
          <Input
            value={row.value}
            placeholder={valuePlaceholder}
            onChange={(e) => updateRow(row.id, { value: e.target.value })}
            disabled={!row.enabled}
            className="font-mono text-sm"
          />
          {showDescription ? (
            <Input
              value={row.description ?? ""}
              placeholder="Description"
              onChange={(e) =>
                updateRow(row.id, { description: e.target.value })
              }
              disabled={!row.enabled}
              className="text-sm"
            />
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => removeRow(row.id)}
            aria-label="Delete row"
          >
            <TrashIcon className="size-4" />
          </Button>
        </div>
      ))}
      <div>
        <Button type="button" variant="outline" size="sm" onClick={addRow}>
          <PlusIcon className="size-4" />
          Add
        </Button>
      </div>
    </div>
  );
}
