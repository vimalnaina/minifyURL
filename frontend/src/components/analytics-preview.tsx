/**
 * Static illustration of the analytics dashboard for the landing page.
 * The numbers are sample data (decorative, hidden from screen readers).
 */
const BARS = [22, 30, 26, 41, 38, 52, 47, 60, 55, 72, 68, 84, 79, 95];
const COUNTRIES = [
  { label: "United States", pct: 42 },
  { label: "India", pct: 27 },
  { label: "Germany", pct: 16 },
  { label: "Brazil", pct: 9 },
];

export function AnalyticsPreview() {
  return (
    <div aria-hidden="true" className="relative rounded-2xl border bg-card/80 p-2 shadow-2xl shadow-primary/10 backdrop-blur">
      {/* window chrome */}
      <div className="flex items-center gap-2 px-3 py-2">
        <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/25" />
        <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/25" />
        <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/25" />
        <span className="ml-3 rounded-md bg-muted px-3 py-1 text-xs text-muted-foreground">minifyurl / launch-post</span>
      </div>

      <div className="grid gap-3 rounded-xl border bg-background p-4 sm:grid-cols-3 sm:p-6">
        <div className="space-y-4 sm:col-span-2">
          <div className="grid grid-cols-3 gap-3">
            {[
              ["Clicks", "1,284"],
              ["Unique", "963"],
              ["Countries", "38"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
              </div>
            ))}
          </div>
          <div className="rounded-lg border p-4">
            <p className="mb-3 text-xs font-medium text-muted-foreground">Clicks · last 14 days</p>
            <div className="flex h-32 items-end gap-1.5">
              {BARS.map((h, i) => (
                <div key={i} className="flex-1 rounded-t bg-primary/80" style={{ height: `${h}%`, opacity: 0.45 + (i / BARS.length) * 0.55 }} />
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-lg border p-4">
          <p className="mb-3 text-xs font-medium text-muted-foreground">Top countries</p>
          <ul className="space-y-3">
            {COUNTRIES.map((c) => (
              <li key={c.label}>
                <div className="flex justify-between text-sm">
                  <span>{c.label}</span>
                  <span className="tabular-nums text-muted-foreground">{c.pct}%</span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${c.pct * 2}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <p className="mb-2 mt-5 text-xs font-medium text-muted-foreground">Devices</p>
          <div className="flex h-2 overflow-hidden rounded-full">
            <div className="w-[58%] bg-primary" />
            <div className="w-[34%] bg-primary/50" />
            <div className="w-[8%] bg-primary/20" />
          </div>
          <div className="mt-2 flex justify-between text-xs text-muted-foreground">
            <span>Mobile 58%</span>
            <span>Desktop 34%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
