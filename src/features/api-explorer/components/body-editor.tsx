"use client";

import {
  PlusIcon,
  TrashIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { tryParseJson, prettyPrintJson } from "../lib/json";
import type { BodyType, FormDataRow, RequestBody } from "../types";
import { createEmptyFormDataRow } from "../types";
import { KeyValueEditor } from "./key-value-editor";

interface BodyEditorProps {
  body: RequestBody;
  onChange: (body: RequestBody) => void;
}

export function BodyEditor({ body, onChange }: BodyEditorProps) {
  const jsonError = useMemo(() => {
    if (body.type !== "json" || !body.json.trim()) return null;
    const parsed = tryParseJson(body.json);
    return parsed.ok ? null : parsed.error;
  }, [body.type, body.json]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label>Body type</Label>
        <Select
          value={body.type}
          onValueChange={(value) => {
            if (!value) return;
            onChange({ ...body, type: value as BodyType });
          }}
          items={[
            { value: "none", label: "None" },
            { value: "json", label: "JSON" },
            { value: "form-data", label: "Form Data" },
            { value: "x-www-form-urlencoded", label: "URL Encoded" },
            { value: "raw", label: "Raw Text" },
          ]}
        >
          <SelectTrigger className="w-full max-w-xs border-b-border">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">None</SelectItem>
            <SelectItem value="json">JSON</SelectItem>
            <SelectItem value="form-data">Form Data</SelectItem>
            <SelectItem value="x-www-form-urlencoded">URL Encoded</SelectItem>
            <SelectItem value="raw">Raw Text</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {body.type === "none" ? (
        <p className="text-sm text-muted-foreground">
          This request does not have a body.
        </p>
      ) : null}

      {body.type === "json" ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                try {
                  onChange({ ...body, json: prettyPrintJson(body.json) });
                } catch {
                  // validation shown below
                }
              }}
            >
              Pretty format
            </Button>
            {jsonError ? (
              <span className="inline-flex items-center gap-1 text-xs text-destructive">
                <WarningCircleIcon className="size-3.5" />
                {jsonError}
              </span>
            ) : (
              <span className="text-xs text-muted-foreground">Valid JSON</span>
            )}
          </div>
          <Textarea
            value={body.json}
            onChange={(e) => onChange({ ...body, json: e.target.value })}
            className="min-h-[220px] font-mono text-sm"
            spellCheck={false}
            aria-invalid={Boolean(jsonError)}
            aria-label="JSON body"
          />
        </div>
      ) : null}

      {body.type === "raw" ? (
        <Textarea
          value={body.raw}
          onChange={(e) => onChange({ ...body, raw: e.target.value })}
          className="min-h-[220px] font-mono text-sm"
          spellCheck={false}
          aria-label="Raw body"
          placeholder="Raw request body"
        />
      ) : null}

      {body.type === "x-www-form-urlencoded" ? (
        <KeyValueEditor
          rows={body.urlEncoded}
          onChange={(urlEncoded) => onChange({ ...body, urlEncoded })}
          emptyLabel="No form fields. Add a key/value pair."
        />
      ) : null}

      {body.type === "form-data" ? (
        <FormDataEditor
          rows={body.formData}
          onChange={(formData) => onChange({ ...body, formData })}
        />
      ) : null}
    </div>
  );
}

function FormDataEditor({
  rows,
  onChange,
}: {
  rows: FormDataRow[];
  onChange: (rows: FormDataRow[]) => void;
}) {
  const updateRow = (id: string, patch: Partial<FormDataRow>) => {
    onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-muted-foreground">
        File fields are sent as filename placeholders in this demo (binary
        multipart is not proxied).
      </p>
      <div className="grid grid-cols-[28px_1fr_100px_1fr_36px] gap-2 px-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        <span className="sr-only">Enabled</span>
        <span>Key</span>
        <span>Type</span>
        <span>Value</span>
        <span className="sr-only">Delete</span>
      </div>
      {rows.map((row) => (
        <div
          key={row.id}
          className="grid grid-cols-[28px_1fr_100px_1fr_36px] items-center gap-2"
        >
          <Checkbox
            checked={row.enabled}
            onCheckedChange={(checked) =>
              updateRow(row.id, { enabled: Boolean(checked) })
            }
            aria-label={`Enable ${row.key || "field"}`}
          />
          <Input
            value={row.key}
            onChange={(e) => updateRow(row.id, { key: e.target.value })}
            disabled={!row.enabled}
            className="font-mono text-sm"
            placeholder="Key"
          />
          <Select
            value={row.type}
            onValueChange={(value) => {
              if (value !== "text" && value !== "file") return;
              updateRow(row.id, {
                type: value,
                value: value === "file" ? "" : row.value,
                fileName: value === "file" ? row.fileName : undefined,
              });
            }}
            items={[
              { value: "text", label: "Text" },
              { value: "file", label: "File" },
            ]}
          >
            <SelectTrigger className="w-full border-b-border" size="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="text">Text</SelectItem>
              <SelectItem value="file">File</SelectItem>
            </SelectContent>
          </Select>
          {row.type === "file" ? (
            <Input
              type="file"
              disabled={!row.enabled}
              className="text-sm"
              onChange={(e) => {
                const file = e.target.files?.[0];
                updateRow(row.id, {
                  fileName: file?.name,
                  value: file?.name ?? "",
                });
              }}
            />
          ) : (
            <Input
              value={row.value}
              onChange={(e) => updateRow(row.id, { value: e.target.value })}
              disabled={!row.enabled}
              className="font-mono text-sm"
              placeholder="Value"
            />
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Delete field"
            onClick={() => {
              const next = rows.filter((r) => r.id !== row.id);
              onChange(next.length ? next : [createEmptyFormDataRow()]);
            }}
          >
            <TrashIcon className="size-4" />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-fit"
        onClick={() => onChange([...rows, createEmptyFormDataRow()])}
      >
        <PlusIcon className="size-4" />
        Add field
      </Button>
    </div>
  );
}
