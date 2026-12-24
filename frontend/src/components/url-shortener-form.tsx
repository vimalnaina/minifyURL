"use client";

import { useState } from "react";
import NextLink from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, BarChart3, Link as LinkIcon, Loader2 } from "lucide-react";

import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import { useRecentLinks } from "@/hooks/use-recent-links";
import { useShorten } from "@/hooks/use-shorten";
import { shortLabel, shortUrl } from "@/lib/short-url";

export function UrlShortenerForm({ isSignedIn = false }: { isSignedIn?: boolean }) {
  const [url, setUrl] = useState("");
  const { shorten, isLoading } = useShorten();
  const { links } = useRecentLinks();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await shorten(url)) setUrl("");
  };

  return (
    <div className="mx-auto w-full max-w-2xl">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-2 rounded-2xl border bg-card p-2 shadow-lg shadow-primary/5 transition-shadow focus-within:ring-2 focus-within:ring-primary/30 sm:flex-row sm:items-center"
      >
        <div className="flex flex-1 items-center gap-3 px-3">
          <LinkIcon className="h-5 w-5 shrink-0 text-muted-foreground" />
          <input
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="Paste a long URL…"
            aria-label="Long URL"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="h-12 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground/70"
          />
        </div>
        <Button type="submit" size="lg" className="h-12 rounded-xl px-6" disabled={isLoading}>
          {isLoading ? <Loader2 className="animate-spin" /> : <ArrowRight />}
          {isLoading ? "Shortening" : "Shorten"}
        </Button>
      </form>

      <p className="mt-3 text-center text-sm text-muted-foreground">
        {isSignedIn ? (
          <>
            Links you create are tracked in your{" "}
            <NextLink href="/dashboard" className="font-medium text-foreground underline-offset-4 hover:underline">
              dashboard
            </NextLink>
            .
          </>
        ) : (
          <>
            <NextLink href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
              Sign in
            </NextLink>{" "}
            to track clicks and choose custom aliases.
          </>
        )}
      </p>

      <AnimatePresence initial={false}>
        {links.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-6 overflow-hidden rounded-2xl border bg-card"
          >
            <div className="border-b px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Your recent links
            </div>
            <ul className="divide-y">
              {links.map((item) => (
                <li key={item.code} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-primary">{shortLabel(item.code)}</p>
                    <p className="truncate text-sm text-muted-foreground" title={item.long_url}>
                      {item.long_url}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {isSignedIn && (
                      <Button asChild variant="ghost" size="sm">
                        <NextLink href={`/dashboard/links/${item.code}`} aria-label="View stats">
                          <BarChart3 />
                        </NextLink>
                      </Button>
                    )}
                    <CopyButton value={shortUrl(item.code)} />
                  </div>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
