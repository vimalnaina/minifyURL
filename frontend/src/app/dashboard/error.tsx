"use client";

import { Button } from "@/components/ui/button";

export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="rounded-xl border bg-card p-10 text-center space-y-3">
      <h2 className="text-lg font-semibold">Couldn&apos;t load this page</h2>
      <p className="text-muted-foreground">The analytics service may be temporarily unavailable.</p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
