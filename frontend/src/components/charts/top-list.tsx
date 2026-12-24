import type { CountItem } from "@/lib/types";

export function TopList({ title, items, empty = "No data yet" }: { title: string; items: CountItem[]; empty?: string }) {
  const total = items.reduce((s, i) => s + i.count, 0) || 1;
  return (
    <div className="rounded-xl border bg-card p-5">
      <h3 className="font-semibold mb-4">{title}</h3>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((i) => (
            <li key={i.label} className="relative">
              <div className="absolute inset-y-0 left-0 rounded bg-primary/10" style={{ width: `${(i.count / total) * 100}%` }} />
              <div className="relative flex justify-between gap-3 px-2 py-1 text-sm">
                <span className="truncate" title={i.label}>{i.label}</span>
                <span className="tabular-nums text-muted-foreground">{i.count.toLocaleString()}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
