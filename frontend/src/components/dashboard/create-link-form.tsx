"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useShorten } from "@/hooks/use-shorten";
import type { Link } from "@/lib/types";
import { shortLabel, shortUrl, SHORT_HOST } from "@/lib/short-url";

export function CreateLinkForm() {
  const [url, setUrl] = useState("");
  const [alias, setAlias] = useState("");
  const [title, setTitle] = useState("");
  const [showOptions, setShowOptions] = useState(false);
  const [created, setCreated] = useState<Link | null>(null);
  const { shorten, isLoading } = useShorten();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const link = await shorten(url, { customAlias: alias || undefined, title: title || undefined });
    if (link) {
      setCreated(link);
      setUrl("");
      setAlias("");
      setTitle("");
    }
  }

  return (
    <div className="rounded-xl border bg-card p-5">
      <form onSubmit={onSubmit} className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            placeholder="https://example.com/a/very/long/url"
            aria-label="Long URL"
            inputMode="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="h-11"
          />
          <Button type="submit" className="h-11 px-6" disabled={isLoading}>
            {isLoading ? "Creating..." : "Create link"}
          </Button>
        </div>
        <button
          type="button"
          onClick={() => setShowOptions((v) => !v)}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronDown className={`h-4 w-4 transition-transform ${showOptions ? "rotate-180" : ""}`} />
          Custom alias & title
        </button>
        {showOptions && (
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="flex items-center rounded-md border border-input bg-background shadow-sm focus-within:ring-1 focus-within:ring-ring">
              <span className="pl-3 text-sm text-muted-foreground whitespace-nowrap">{SHORT_HOST}/</span>
              <input
                placeholder="my-alias"
                aria-label="Custom alias"
                value={alias}
                maxLength={32}
                pattern="[A-Za-z0-9_\-]{3,32}"
                title="3-32 letters, numbers, - or _"
                onChange={(e) => setAlias(e.target.value)}
                className="h-9 w-full bg-transparent px-1 text-sm outline-none"
              />
            </div>
            <Input placeholder="Title (optional)" aria-label="Title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
          </div>
        )}
      </form>
      {created && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-muted/60 px-4 py-3">
          <div className="min-w-0">
            <p className="font-medium text-primary">{shortLabel(created.code)}</p>
            <p className="text-xs text-muted-foreground truncate">{created.long_url}</p>
          </div>
          <CopyButton value={shortUrl(created.code)} />
        </div>
      )}
    </div>
  );
}
