"use client";

import { useState } from "react";
import NextLink from "next/link";
import { motion } from "framer-motion";
import { BarChart3, Link as LinkIcon } from "lucide-react";

import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
    <div className="w-full max-w-3xl mx-auto">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-grow">
            <Input
              type="text"
              inputMode="url"
              autoComplete="off"
              placeholder="Enter your long URL here..."
              aria-label="Long URL"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="pr-10 h-12"
            />
            <LinkIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-5 w-5" />
          </div>
          <Button type="submit" className="h-12 px-8" disabled={isLoading}>
            {isLoading ? "Shortening..." : "Shorten URL"}
          </Button>
        </div>
      </form>

      <p className="mt-3 text-sm text-muted-foreground">
        {isSignedIn ? (
          <>
            Links you create are tracked in your{" "}
            <NextLink href="/dashboard" className="underline underline-offset-4 hover:text-foreground">
              dashboard
            </NextLink>
            .
          </>
        ) : (
          <>
            <NextLink href="/login" className="underline underline-offset-4 hover:text-foreground">
              Sign in
            </NextLink>{" "}
            to track clicks, countries and referrers, and to choose custom aliases.
          </>
        )}
      </p>

      {links.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mt-6 p-4 border rounded-lg bg-card text-left"
        >
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Recent URLs</h2>
            <div className="space-y-3">
              {links.map((item) => (
                <div key={item.code} className="flex flex-col sm:flex-row justify-between gap-4">
                  <div className="min-w-0 flex-grow">
                    <p className="text-lg font-medium text-primary">{shortLabel(item.code)}</p>
                    <p className="text-sm text-muted-foreground truncate" title={item.long_url}>
                      {item.long_url}
                    </p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {isSignedIn && (
                      <Button asChild variant="ghost" size="sm">
                        <NextLink href={`/dashboard/links/${item.code}`}>
                          <BarChart3 /> Stats
                        </NextLink>
                      </Button>
                    )}
                    <CopyButton value={shortUrl(item.code)} className="min-w-[100px]" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
