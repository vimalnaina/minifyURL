"use client";

import { useTransition } from "react";
import NextLink from "next/link";
import { BarChart3, Ban, CircleCheck, Trash2 } from "lucide-react";

import { deleteLinkAction, setLinkDisabledAction } from "@/app/actions";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { formatDate } from "@/lib/format";
import { shortLabel, shortUrl } from "@/lib/short-url";
import type { Link } from "@/lib/types";

export function LinksTable({ links, showOwner = false }: { links: Link[]; showOwner?: boolean }) {
  if (links.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">
        No links yet. Create your first one above.
      </div>
    );
  }
  return (
    <div className="rounded-xl border bg-card overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b bg-muted/40 text-left text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-medium">Short link</th>
            <th className="px-4 py-3 font-medium">Destination</th>
            {showOwner && <th className="px-4 py-3 font-medium">Owner</th>}
            <th className="px-4 py-3 font-medium text-right">Clicks</th>
            <th className="px-4 py-3 font-medium">Created</th>
            <th className="px-4 py-3 font-medium text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {links.map((link) => (
            <LinkRow key={link.code} link={link} showOwner={showOwner} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LinkRow({ link, showOwner }: { link: Link; showOwner: boolean }) {
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, success: string) =>
    startTransition(async () => {
      const r = await fn();
      toast(r.ok ? { title: success } : { title: "Action failed", description: r.error, variant: "destructive" });
    });

  return (
    <tr className={`border-b last:border-0 ${pending ? "opacity-50" : ""}`}>
      <td className="px-4 py-3 align-top">
        <div className="flex items-center gap-2">
          <span className={`font-medium ${link.disabled ? "line-through text-muted-foreground" : "text-primary"}`}>
            {shortLabel(link.code)}
          </span>
          <CopyButton value={shortUrl(link.code)} label="" variant="ghost" size="icon" className="h-7 w-7" aria-label="Copy short link" />
        </div>
        {link.title && <p className="text-xs text-muted-foreground">{link.title}</p>}
        {link.disabled && (
          <span className="mt-1 inline-block rounded bg-destructive/10 px-1.5 py-0.5 text-xs text-destructive">Disabled</span>
        )}
      </td>
      <td className="px-4 py-3 align-top max-w-xs">
        <a href={link.long_url} target="_blank" rel="noopener noreferrer" className="block truncate text-muted-foreground hover:underline" title={link.long_url}>
          {link.long_url}
        </a>
      </td>
      {showOwner && (
        <td className="px-4 py-3 align-top text-xs text-muted-foreground font-mono">
          {link.owner_id === "anonymous" ? "anonymous" : link.owner_id.slice(0, 8)}
        </td>
      )}
      <td className="px-4 py-3 align-top text-right tabular-nums">{link.click_count.toLocaleString()}</td>
      <td className="px-4 py-3 align-top whitespace-nowrap text-muted-foreground">{formatDate(link.created_at)}</td>
      <td className="px-4 py-3 align-top">
        <div className="flex justify-end gap-1">
          <Button asChild variant="ghost" size="sm" title="Analytics">
            <NextLink href={`/dashboard/links/${encodeURIComponent(link.code)}`}>
              <BarChart3 />
              <span className="sr-only">Analytics</span>
            </NextLink>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={pending}
            title={link.disabled ? "Enable" : "Disable"}
            onClick={() =>
              run(() => setLinkDisabledAction(link.code, !link.disabled), link.disabled ? "Link enabled" : "Link disabled")
            }
          >
            {link.disabled ? <CircleCheck /> : <Ban />}
            <span className="sr-only">{link.disabled ? "Enable" : "Disable"}</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={pending}
            title="Delete"
            className="text-destructive hover:text-destructive"
            onClick={() => {
              if (confirm(`Delete ${shortLabel(link.code)}? The short link will stop working.`)) {
                run(() => deleteLinkAction(link.code), "Link deleted");
              }
            }}
          >
            <Trash2 />
            <span className="sr-only">Delete</span>
          </Button>
        </div>
      </td>
    </tr>
  );
}
