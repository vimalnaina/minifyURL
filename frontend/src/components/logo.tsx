import Link from "next/link";

import { cn } from "@/lib/utils";

/** Two chevrons closing in on a dot: a long link being compressed to a short one. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("h-7 w-7 shrink-0", className)} aria-hidden="true">
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <path
        d="M8 11l4.5 5L8 21M24 11l-4.5 5 4.5 5"
        fill="none"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="16" r="2.2" fill="white" />
    </svg>
  );
}

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2", className)} aria-label="MinifyURL home">
      <LogoMark />
      <span className="text-lg font-semibold tracking-tight">
        minify<span className="text-muted-foreground">url</span>
      </span>
    </Link>
  );
}
