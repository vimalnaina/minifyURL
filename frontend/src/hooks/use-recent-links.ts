"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

/**
 * Links created on this device, kept in localStorage.
 *
 * Previously every component called its own useLocalStorage() with its own
 * React state. The hero form and the floating shortener then held separate
 * copies, and whichever saved last overwrote the other's links. They also
 * read localStorage during the first render, which made the server and client
 * HTML differ (a hydration mismatch). useSyncExternalStore gives one shared
 * source of truth, with a stable server snapshot ("[]") for SSR.
 */

export interface RecentLink {
  code: string;
  long_url: string;
  created_at?: string;
}

const KEY = "recentUrls";
const MAX = 10;
const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) onChange(); // another tab changed it
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): string {
  try {
    return localStorage.getItem(KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

const getServerSnapshot = () => "[]";

function parse(raw: string): RecentLink[] {
  try {
    const arr: unknown = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    const out: RecentLink[] = [];
    for (const i of arr) {
      // Entries saved by the old version used `short_url` instead of `code`.
      const code: unknown = i?.code ?? i?.short_url;
      const longUrl: unknown = i?.long_url;
      if (typeof code === "string" && code && typeof longUrl === "string") {
        out.push({ code, long_url: longUrl, created_at: typeof i.created_at === "string" ? i.created_at : undefined });
      }
    }
    return out;
  } catch {
    return [];
  }
}

function write(links: RecentLink[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(links));
  } catch {
    // storage full or disabled: the list is only a convenience
  }
  listeners.forEach((l) => l());
}

export function useRecentLinks() {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const links = useMemo(() => parse(raw), [raw]);

  const add = useCallback((link: RecentLink) => {
    const current = parse(getSnapshot()).filter((l) => l.code !== link.code);
    write([link, ...current].slice(0, MAX));
  }, []);

  const clear = useCallback(() => write([]), []);

  return { links, add, clear };
}
