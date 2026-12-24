import type { Metadata } from "next";

import { BarChart } from "@/components/charts/bar-chart";
import { parseDays, RangePicker } from "@/components/range-picker";
import { StatCard } from "@/components/stat-card";
import { adminOverview } from "@/lib/api";
import { guard, requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Admin · MinifyURL" };

export default async function AdminOverviewPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const admin = await requireAdmin();
  const days = parseDays((await searchParams).days);
  const ov = await guard(adminOverview(admin.id, days));

  return (
    <>
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Overview</h1>
          <p className="text-muted-foreground">Platform-wide activity.</p>
        </div>
        <RangePicker days={days} basePath="/admin" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Total users" value={ov.totals.users} />
        <StatCard label="Active links" value={ov.totals.links} />
        <StatCard label={`Clicks (${days}d)`} value={ov.window.clicks} />
        <StatCard label={`Links created (${days}d)`} value={ov.window.links_created} />
        <StatCard label={`New users (${days}d)`} value={ov.window.users_created} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border bg-card p-5">
          <h2 className="mb-4 font-semibold">Clicks per day</h2>
          <BarChart data={ov.timeseries} valueKey="clicks" />
        </div>
        <div className="rounded-xl border bg-card p-5">
          <h2 className="mb-4 font-semibold">Links created per day</h2>
          <BarChart data={ov.timeseries} valueKey="links_created" />
        </div>
      </div>
    </>
  );
}
