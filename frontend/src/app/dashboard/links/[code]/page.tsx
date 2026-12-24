import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";

import { BarChart } from "@/components/charts/bar-chart";
import { TopList } from "@/components/charts/top-list";
import { CopyButton } from "@/components/copy-button";
import { parseDays, RangePicker } from "@/components/range-picker";
import { StatCard } from "@/components/stat-card";
import { getLinkStats } from "@/lib/api";
import { BackendError } from "@/lib/backend";
import { formatDate, formatDateTime } from "@/lib/format";
import { guard, requireUser } from "@/lib/session";
import { shortLabel, shortUrl } from "@/lib/short-url";

type Props = { params: Promise<{ code: string }>; searchParams: Promise<{ days?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  return { title: `${code} analytics · MinifyURL` };
}

export default async function LinkStatsPage({ params, searchParams }: Props) {
  const { code } = await params;
  const days = parseDays((await searchParams).days);
  const user = await requireUser(`/dashboard/links/${code}`);

  let stats;
  try {
    stats = await guard(getLinkStats(user.id, code, days));
  } catch (err) {
    if (err instanceof BackendError && err.status === 404) notFound();
    throw err;
  }
  const { link, totals } = stats;

  return (
    <>
      <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> All links
      </Link>

      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-primary">{shortLabel(link.code)}</h1>
            <CopyButton value={shortUrl(link.code)} />
            {link.disabled && <span className="rounded bg-destructive/10 px-2 py-0.5 text-xs text-destructive">Disabled</span>}
          </div>
          {link.title && <p className="mt-1 font-medium">{link.title}</p>}
          <a href={link.long_url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex max-w-full items-center gap-1 text-sm text-muted-foreground hover:underline">
            <span className="truncate">{link.long_url}</span> <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
          <p className="mt-1 text-xs text-muted-foreground">Created {formatDate(link.created_at)}</p>
        </div>
        <RangePicker days={days} basePath={`/dashboard/links/${encodeURIComponent(code)}`} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={`Clicks (${days}d)`} value={totals.clicks} />
        <StatCard label={`Unique visitors (${days}d)`} value={totals.uniques} hint="Counted per day" />
        <StatCard label="All-time clicks" value={link.click_count} hint={`Last click ${formatDateTime(link.last_clicked_at)}`} />
        <StatCard label={`Bot / preview hits (${days}d)`} value={totals.bots} hint="Excluded from clicks" />
      </div>

      <div className="rounded-xl border bg-card p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold">Clicks per day</h2>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-primary/80" /> clicks</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-primary/40" /> unique</span>
          </div>
        </div>
        <BarChart data={stats.timeseries} valueKey="clicks" secondaryKey="uniques" />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <TopList title="Countries" items={stats.countries} />
        <TopList title="Referrers" items={stats.referrers} />
        <TopList title="Devices" items={stats.devices} />
        <TopList title="Browsers" items={stats.browsers} />
        <TopList title="Operating systems" items={stats.os} />
      </div>

      <div className="rounded-xl border bg-card overflow-x-auto">
        <h2 className="px-5 pt-5 font-semibold">Recent clicks</h2>
        {stats.recent_clicks.length === 0 ? (
          <p className="p-5 text-sm text-muted-foreground">No clicks yet. Share your link!</p>
        ) : (
          <table className="mt-3 w-full text-sm">
            <thead className="border-y bg-muted/40 text-left text-muted-foreground">
              <tr>
                <th className="px-5 py-2 font-medium">Time</th>
                <th className="px-5 py-2 font-medium">Location</th>
                <th className="px-5 py-2 font-medium">Referrer</th>
                <th className="px-5 py-2 font-medium">Device</th>
              </tr>
            </thead>
            <tbody>
              {stats.recent_clicks.map((c, i) => (
                <tr key={`${c.ts}-${i}`} className="border-b last:border-0">
                  <td className="px-5 py-2 whitespace-nowrap">{formatDateTime(c.ts)}</td>
                  <td className="px-5 py-2">{c.city !== "unknown" ? `${c.city}, ` : ""}{c.country}</td>
                  <td className="px-5 py-2">{c.referrer}</td>
                  <td className="px-5 py-2 text-muted-foreground">{c.device} · {c.browser} · {c.os}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="px-5 py-3 text-xs text-muted-foreground border-t">Raw click events are kept for 90 days. Daily totals are kept longer.</p>
      </div>
    </>
  );
}
