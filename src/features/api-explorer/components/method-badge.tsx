import { cn } from "@/lib/utils";
import type { HttpMethod } from "../types";

const METHOD_STYLES: Record<HttpMethod, string> = {
  GET: "text-emerald-700 bg-emerald-500/10 border-emerald-500/20",
  POST: "text-sky-700 bg-sky-500/10 border-sky-500/20",
  PUT: "text-amber-700 bg-amber-500/10 border-amber-500/20",
  PATCH: "text-orange-700 bg-orange-500/10 border-orange-500/20",
  DELETE: "text-red-700 bg-red-500/10 border-red-500/20",
  HEAD: "text-violet-700 bg-violet-500/10 border-violet-500/20",
  OPTIONS: "text-slate-700 bg-slate-500/10 border-slate-500/20",
};

export function MethodBadge({
  method,
  className,
  size = "sm",
}: {
  method: HttpMethod;
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded border font-mono font-semibold uppercase tracking-wide",
        size === "sm" ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-1 text-xs",
        METHOD_STYLES[method],
        className
      )}
    >
      {method}
    </span>
  );
}

export function statusTone(status: number | null): string {
  if (status == null) return "text-muted-foreground";
  if (status >= 200 && status < 300) return "text-emerald-600";
  if (status >= 300 && status < 400) return "text-amber-600";
  if (status >= 400 && status < 500) return "text-orange-600";
  if (status >= 500) return "text-red-600";
  return "text-muted-foreground";
}

export function statusBg(status: number | null): string {
  if (status == null) return "bg-muted text-muted-foreground";
  if (status >= 200 && status < 300) return "bg-emerald-500/15 text-emerald-700 border-emerald-500/25";
  if (status >= 300 && status < 400) return "bg-amber-500/15 text-amber-700 border-amber-500/25";
  if (status >= 400 && status < 500) return "bg-orange-500/15 text-orange-700 border-orange-500/25";
  if (status >= 500) return "bg-red-500/15 text-red-700 border-red-500/25";
  return "bg-muted text-muted-foreground";
}
