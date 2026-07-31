"use client";

import { CopyIcon } from "@phosphor-icons/react";
import { useTheme } from "next-themes";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import { oneLight } from "react-syntax-highlighter/dist/esm/styles/prism";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { CODEGEN_LANGUAGES, generateCode } from "../lib/codegen";
import { copyToClipboard } from "../lib/json";
import { buildVariableMap, getActiveVariables } from "../lib/env";
import { useExplorerStore } from "../store/explorer-store";
import type { CodegenLanguage } from "../types";

const SyntaxHighlighter = dynamic(
  () => import("react-syntax-highlighter").then((mod) => mod.Prism),
  {
    ssr: false,
    loading: () => (
      <pre className="min-h-[120px] p-3 font-mono text-xs text-muted-foreground">
        Loading preview…
      </pre>
    ),
  }
);

const LANG_MAP: Record<CodegenLanguage, string> = {
  curl: "bash",
  "javascript-fetch": "javascript",
  "javascript-axios": "javascript",
  "typescript-fetch": "typescript",
  "python-requests": "python",
  go: "go",
  java: "java",
  php: "php",
};

const DEFAULT_LANGUAGE: CodegenLanguage = "curl";

export function CodegenDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [language, setLanguage] = useState<CodegenLanguage>(DEFAULT_LANGUAGE);
  const { resolvedTheme } = useTheme();
  const draft = useExplorerStore((s) => s.draft);
  const environments = useExplorerStore((s) => s.environments);
  const activeEnvironmentId = useExplorerStore((s) => s.activeEnvironmentId);

  const code = useMemo(() => {
    const vars = buildVariableMap(
      getActiveVariables(environments, activeEnvironmentId)
    );
    return generateCode(language, draft, vars);
  }, [language, draft, environments, activeEnvironmentId]);

  const languageItems = CODEGEN_LANGUAGES.map((lang) => ({
    value: lang.id,
    label: lang.label,
  }));

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setLanguage(DEFAULT_LANGUAGE);
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-h-[85vh] overflow-x-hidden overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Generate code</DialogTitle>
        </DialogHeader>
        <div className="flex min-w-0 flex-col gap-3">
          <Select
            value={language}
            onValueChange={(value) => {
              if (value) setLanguage(value as CodegenLanguage);
            }}
            items={languageItems}
          >
            <SelectTrigger className="w-full max-w-sm border-b-border">
              <SelectValue placeholder="Select language" />
            </SelectTrigger>
            <SelectContent>
              {CODEGEN_LANGUAGES.map((lang) => (
                <SelectItem key={lang.id} value={lang.id}>
                  {lang.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="min-w-0 overflow-x-auto border border-border/60">
            {open ? (
              <SyntaxHighlighter
                language={LANG_MAP[language]}
                style={resolvedTheme === "dark" ? oneDark : oneLight}
                customStyle={{
                  margin: 0,
                  fontSize: 12,
                  background: "transparent",
                  padding: 12,
                  overflow: "visible",
                }}
              >
                {code}
              </SyntaxHighlighter>
            ) : null}
          </div>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              const ok = await copyToClipboard(code);
              toast[ok ? "success" : "error"](ok ? "Code copied" : "Copy failed");
            }}
          >
            <CopyIcon className="size-4" />
            Copy
          </Button>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
