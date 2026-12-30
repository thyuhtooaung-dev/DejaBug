"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { codeToHtml } from "shiki";
import { toast } from "sonner";
import { inferCodeLanguage } from "@/lib/format";

interface CodeBlockProps {
  label?: string;
  content: string;
  language?: string;
  framework?: string;
  maxHeightClass?: string;
}

export function CodeBlock({
  label,
  content,
  language,
  framework,
  maxHeightClass,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const [html, setHtml] = useState<string | null>(null);

  const resolvedLang = language ?? inferCodeLanguage(content, framework);

  useEffect(() => {
    let active = true;
    if (resolvedLang === "text") {
      setHtml(null);
      return;
    }

    codeToHtml(content, {
      lang: resolvedLang,
      theme: "github-dark-default",
    })
      .then((rendered) => {
        if (active) setHtml(rendered);
      })
      .catch(() => {
        if (active) setHtml(null);
      });

    return () => {
      active = false;
    };
  }, [content, resolvedLang]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      toast.error("Clipboard unavailable.");
    }
  }

  return (
    <section className="overflow-hidden rounded-[6px] border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2">
          {label ? (
            <span className="font-medium text-muted-foreground">{label}</span>
          ) : null}
          {resolvedLang !== "text" ? (
            <span className="rounded-[3px] border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              {resolvedLang}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-verified" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Copy
            </>
          )}
        </button>
      </div>

      <div
        className={`overflow-x-auto bg-[#0d1117] text-xs leading-relaxed ${maxHeightClass ?? ""}`}
      >
        {html ? (
          <div
            className="[&_code]:font-mono [&_pre]:!m-0 [&_pre]:!bg-transparent [&_pre]:p-4 [&_pre]:text-xs [&_pre]:leading-relaxed"
            // biome-ignore lint/security/noDangerouslySetInnerHtml: shiki outputs escaped syntax-highlighted HTML
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <pre className="p-4 font-mono text-xs leading-relaxed text-foreground">
            {content}
          </pre>
        )}
      </div>
    </section>
  );
}
