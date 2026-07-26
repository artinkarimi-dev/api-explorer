"use client";

import {
  CaretDownIcon,
  CaretRightIcon,
  CopyIcon,
  DownloadSimpleIcon,
  ArrowsOutIcon,
  ArrowsInIcon,
  MagnifyingGlassIcon,
} from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  copyToClipboard,
  detectBodyKind,
  downloadTextFile,
  minifyJson,
  prettyPrintJson,
  tryParseJson,
} from "../lib/json";

function highlightText(text: string, query: string, activeIndex: number) {
  if (!query) return [{ text, match: false, active: false }];
  const lower = text.toLowerCase();
  const q = query.toLowerCase();
  const parts: { text: string; match: boolean; active: boolean }[] = [];
  let from = 0;
  let matchOrdinal = 0;
  let idx = lower.indexOf(q, from);
  while (idx !== -1) {
    if (idx > from) {
      parts.push({ text: text.slice(from, idx), match: false, active: false });
    }
    parts.push({
      text: text.slice(idx, idx + q.length),
      match: true,
      active: matchOrdinal === activeIndex,
    });
    matchOrdinal += 1;
    from = idx + q.length;
    idx = lower.indexOf(q, from);
  }
  if (from < text.length) {
    parts.push({ text: text.slice(from), match: false, active: false });
  }
  return parts;
}

function countMatches(text: string, query: string) {
  if (!query) return 0;
  const lower = text.toLowerCase();
  const q = query.toLowerCase();
  let count = 0;
  let idx = lower.indexOf(q);
  while (idx !== -1) {
    count += 1;
    idx = lower.indexOf(q, idx + q.length);
  }
  return count;
}

function Highlighted({
  text,
  query,
  activeMatch,
  matchOffset,
}: {
  text: string;
  query: string;
  activeMatch: number;
  matchOffset: number;
}) {
  const parts = highlightText(text, query, activeMatch - matchOffset);
  return (
    <>
      {parts.map((part, i) =>
        part.match ? (
          <mark
            key={i}
            className={cn(
              "rounded-sm px-0.5",
              part.active
                ? "bg-amber-400 text-amber-950"
                : "bg-yellow-300/70 text-foreground dark:bg-yellow-500/40"
            )}
          >
            {part.text}
          </mark>
        ) : (
          <span key={i}>{part.text}</span>
        )
      )}
    </>
  );
}

function collectMatchOffsets(
  data: unknown,
  query: string,
  path: string[] = []
): { key: string; offset: number }[] {
  if (!query) return [];
  const entries: { key: string; offset: number }[] = [];
  let offset = 0;

  const walk = (value: unknown, name?: string) => {
    if (name !== undefined) {
      entries.push({ key: path.concat(name).join("."), offset });
      offset += countMatches(name, query);
    }
    if (value !== null && typeof value === "object") {
      if (Array.isArray(value)) {
        value.forEach((item, index) => walk(item, String(index)));
      } else {
        Object.entries(value as Record<string, unknown>).forEach(([k, v]) =>
          walk(v, k)
        );
      }
      return;
    }
    const leafKey = path.concat(name ?? "value").join(".");
    entries.push({ key: `${leafKey}::value`, offset });
    offset += countMatches(String(value), query);
  };

  walk(data);
  return entries;
}

function JsonNode({
  data,
  name,
  depth = 0,
  forceExpand,
  query,
  activeMatch,
  offsets,
  path = [],
}: {
  data: unknown;
  name?: string;
  depth?: number;
  forceExpand?: boolean | null;
  query: string;
  activeMatch: number;
  offsets: Map<string, number>;
  path?: string[];
}) {
  const isObject = data !== null && typeof data === "object";
  const isArray = Array.isArray(data);
  const [open, setOpen] = useState(depth < 2);
  const expanded =
    forceExpand === null || forceExpand === undefined ? open : forceExpand;
  const nodePath = name !== undefined ? [...path, name] : path;
  const keyOffset = offsets.get(nodePath.join(".")) ?? 0;

  if (!isObject) {
    const valueOffset =
      offsets.get(`${nodePath.join(".")}::value`) ??
      offsets.get([...path, "value"].join(".") + "::value") ??
      keyOffset;
    return (
      <div className="font-mono text-[13px] leading-6" style={{ paddingLeft: depth * 12 }}>
        {name !== undefined ? (
          <span className="text-sky-700 dark:text-sky-400">
            &quot;
            <Highlighted
              text={name}
              query={query}
              activeMatch={activeMatch}
              matchOffset={keyOffset}
            />
            &quot;
          </span>
        ) : null}
        {name !== undefined ? <span className="text-muted-foreground">: </span> : null}
        <PrimitiveValue
          value={data}
          query={query}
          activeMatch={activeMatch}
          matchOffset={valueOffset}
        />
      </div>
    );
  }

  const entries = isArray
    ? (data as unknown[]).map((v, i) => [String(i), v] as const)
    : Object.entries(data as Record<string, unknown>);

  return (
    <div style={{ paddingLeft: depth === 0 ? 0 : 12 }}>
      <button
        type="button"
        className="inline-flex items-center gap-1 font-mono text-[13px] leading-6 hover:bg-muted/50"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={expanded}
      >
        {expanded ? (
          <CaretDownIcon className="size-3.5 text-muted-foreground" />
        ) : (
          <CaretRightIcon className="size-3.5 text-muted-foreground" />
        )}
        {name !== undefined ? (
          <span className="text-sky-700 dark:text-sky-400">
            &quot;
            <Highlighted
              text={name}
              query={query}
              activeMatch={activeMatch}
              matchOffset={keyOffset}
            />
            &quot;
          </span>
        ) : null}
        {name !== undefined ? <span className="text-muted-foreground">: </span> : null}
        <span className="text-muted-foreground">{isArray ? "[" : "{"}</span>
        {!expanded ? (
          <span className="text-muted-foreground">
            {isArray ? `${entries.length}` : `${entries.length} keys`}
            {isArray ? "]" : "}"}
          </span>
        ) : null}
      </button>
      {expanded ? (
        <div>
          {entries.map(([k, v]) => (
            <JsonNode
              key={k}
              name={isArray ? undefined : k}
              data={v}
              depth={depth + 1}
              forceExpand={forceExpand}
              query={query}
              activeMatch={activeMatch}
              offsets={offsets}
              path={isArray ? [...nodePath, k] : nodePath}
            />
          ))}
          <div
            className="font-mono text-[13px] leading-6 text-muted-foreground"
            style={{ paddingLeft: 12 }}
          >
            {isArray ? "]" : "}"}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PrimitiveValue({
  value,
  query,
  activeMatch,
  matchOffset,
}: {
  value: unknown;
  query: string;
  activeMatch: number;
  matchOffset: number;
}) {
  if (value === null)
    return <span className="text-orange-600 dark:text-orange-400">null</span>;
  if (typeof value === "string")
    return (
      <span className="text-emerald-700 dark:text-emerald-400">
        &quot;
        <Highlighted
          text={value}
          query={query}
          activeMatch={activeMatch}
          matchOffset={matchOffset}
        />
        &quot;
      </span>
    );
  if (typeof value === "number")
    return (
      <span className="text-violet-700 dark:text-violet-400">
        <Highlighted
          text={String(value)}
          query={query}
          activeMatch={activeMatch}
          matchOffset={matchOffset}
        />
      </span>
    );
  if (typeof value === "boolean")
    return (
      <span className="text-amber-700 dark:text-amber-400">
        <Highlighted
          text={String(value)}
          query={query}
          activeMatch={activeMatch}
          matchOffset={matchOffset}
        />
      </span>
    );
  return <span>{String(value)}</span>;
}

export function ResponseBodyView({
  body,
  contentType,
  forceRaw = false,
}: {
  body: string;
  contentType: string;
  forceRaw?: boolean;
}) {
  const kind = forceRaw ? (body ? "text" : "empty") : detectBodyKind(body, contentType);
  const [forceExpand, setForceExpand] = useState<boolean | null>(null);
  const [pretty, setPretty] = useState(true);
  const [query, setQuery] = useState("");
  const [activeMatch, setActiveMatch] = useState(0);
  const searchQuery = query.trim();

  const display = useMemo(() => {
    if (kind !== "json") return body;
    if (!pretty) {
      try {
        return minifyJson(body);
      } catch {
        return body;
      }
    }
    try {
      return prettyPrintJson(body);
    } catch {
      return body;
    }
  }, [body, kind, pretty]);

  const parsed = useMemo(() => {
    if (kind !== "json") return null;
    const result = tryParseJson(body);
    return result.ok ? result.value : null;
  }, [body, kind]);

  const matchCount = useMemo(
    () => countMatches(display, searchQuery),
    [display, searchQuery]
  );

  const safeActiveMatch =
    matchCount === 0 ? 0 : Math.min(activeMatch, matchCount - 1);

  const offsetMap = useMemo(() => {
    if (!parsed || !searchQuery) return new Map<string, number>();
    return new Map(
      collectMatchOffsets(parsed, searchQuery).map((item) => [
        item.key,
        item.offset,
      ])
    );
  }, [parsed, searchQuery]);

  if (kind === "empty") {
    return (
      <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
        Empty response body
      </div>
    );
  }

  const goNext = () => {
    if (matchCount === 0) return;
    setActiveMatch((i) => (i + 1) % matchCount);
  };
  const goPrev = () => {
    if (matchCount === 0) return;
    setActiveMatch((i) => (i - 1 + matchCount) % matchCount);
  };

  const rawParts = highlightText(display, searchQuery, safeActiveMatch);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {kind === "json" ? (
          <>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => setForceExpand(true)}
            >
              <ArrowsOutIcon className="size-3.5" />
              Expand all
            </Button>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => setForceExpand(false)}
            >
              <ArrowsInIcon className="size-3.5" />
              Collapse all
            </Button>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => setPretty((p) => !p)}
            >
              {pretty ? "Minify" : "Pretty"}
            </Button>
          </>
        ) : null}
        <Button
          type="button"
          size="xs"
          variant="outline"
          onClick={async () => {
            const ok = await copyToClipboard(display);
            toast[ok ? "success" : "error"](ok ? "Copied body" : "Copy failed");
          }}
        >
          <CopyIcon className="size-3.5" />
          Copy
        </Button>
        <Button
          type="button"
          size="xs"
          variant="outline"
          onClick={() =>
            downloadTextFile(
              kind === "json" ? "response.json" : "response.txt",
              display,
              kind === "json" ? "application/json" : "text/plain"
            )
          }
        >
          <DownloadSimpleIcon className="size-3.5" />
          Download
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveMatch(0);
            }}
            placeholder="Find in response…"
            className="h-8 pl-7 font-mono text-xs"
            aria-label="Search response body"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (e.shiftKey) goPrev();
                else goNext();
              }
            }}
          />
        </div>
        <span className="text-xs text-muted-foreground">
          {searchQuery
            ? matchCount === 0
              ? "No matches"
              : `${safeActiveMatch + 1}/${matchCount}`
            : ""}
        </span>
        <Button
          type="button"
          size="xs"
          variant="outline"
          disabled={matchCount === 0}
          onClick={goPrev}
          aria-label="Previous match"
        >
          Prev
        </Button>
        <Button
          type="button"
          size="xs"
          variant="outline"
          disabled={matchCount === 0}
          onClick={goNext}
          aria-label="Next match"
        >
          Next
        </Button>
      </div>

      {kind === "json" && parsed !== null && pretty ? (
        <div className="overflow-auto rounded-none border border-border/60 bg-muted/20 p-3">
          <JsonNode
            data={parsed}
            forceExpand={forceExpand}
            query={searchQuery}
            activeMatch={safeActiveMatch}
            offsets={offsetMap}
          />
        </div>
      ) : (
        <pre
          className={cn(
            "overflow-auto rounded-none border border-border/60 bg-muted/20 p-3 font-mono text-[13px] leading-6 whitespace-pre-wrap break-all"
          )}
        >
          {rawParts.map((part, i) =>
            part.match ? (
              <mark
                key={i}
                className={cn(
                  "rounded-sm px-0.5",
                  part.active
                    ? "bg-amber-400 text-amber-950"
                    : "bg-yellow-300/70 text-foreground dark:bg-yellow-500/40"
                )}
              >
                {part.text}
              </mark>
            ) : (
              <span key={i}>{part.text}</span>
            )
          )}
        </pre>
      )}
    </div>
  );
}
