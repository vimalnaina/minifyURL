import Link from "next/link";

export const RANGES = [7, 30, 90] as const;

export function parseDays(value: string | string[] | undefined, fallback = 30): number {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return (RANGES as readonly number[]).includes(n) ? n : fallback;
}

export function RangePicker({ days, basePath }: { days: number; basePath: string }) {
  return (
    <div className="inline-flex rounded-md border p-0.5 text-sm">
      {RANGES.map((r) => (
        <Link
          key={r}
          href={`${basePath}?days=${r}`}
          className={`px-3 py-1 rounded ${r === days ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
        >
          {r}d
        </Link>
      ))}
    </div>
  );
}
