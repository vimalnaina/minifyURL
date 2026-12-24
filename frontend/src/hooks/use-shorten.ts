"use client";

import { useState } from "react";

import { createShortLinkAction } from "@/app/actions";
import { useRecentLinks } from "@/hooks/use-recent-links";
import { useToast } from "@/hooks/use-toast";
import type { Link } from "@/lib/types";

/** Add https:// when the user pastes "example.com/page". */
export function withScheme(input: string): string {
  const v = input.trim();
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(v) ? v : `https://${v}`;
}

/** Shared by the hero form, the floating shortener and the dashboard form. */
export function useShorten() {
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const { add } = useRecentLinks();

  async function shorten(rawUrl: string, opts: { customAlias?: string; title?: string } = {}): Promise<Link | null> {
    if (!rawUrl.trim()) {
      toast({ title: "Please enter a URL", description: "You need to provide a URL to shorten.", variant: "destructive" });
      return null;
    }
    const longUrl = withScheme(rawUrl);
    try {
      new URL(longUrl);
    } catch {
      toast({ title: "Invalid URL", description: "Please enter a valid web address.", variant: "destructive" });
      return null;
    }

    setIsLoading(true);
    try {
      const result = await createShortLinkAction({ longUrl, ...opts });
      if (!result.ok) {
        toast({ title: "Couldn't shorten that URL", description: result.error, variant: "destructive" });
        return null;
      }
      add({ code: result.data.code, long_url: result.data.long_url, created_at: result.data.created_at });
      toast({ title: "URL shortened!", description: "Your short link is ready to share." });
      return result.data;
    } catch {
      toast({ title: "Network error", description: "Please try again.", variant: "destructive" });
      return null;
    } finally {
      setIsLoading(false);
    }
  }

  return { shorten, isLoading };
}
