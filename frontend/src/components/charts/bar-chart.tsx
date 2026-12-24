/**
 * Dependency-free time-series bar chart (CSS only, so it renders on the server).
 * Each bar shows a tooltip with the exact value.
 */
export function BarChart({
  data,
  valueKey,
  secondaryKey,
  height = 180,
}: {
  data: Record<string, number | string>[];
  valueKey: string;
  secondaryKey?: string;
  height?: number;
}) {
  const max = Math.max(1, ...data.map((d) => Number(d[valueKey]) || 0));
  const first = data[0]?.date as string | undefined;
  const last = data[data.length - 1]?.date as string | undefined;

  return (
    <div>
      <div className="flex items-end gap-[2px]" style={{ height }} role="img" aria-label={`${valueKey} per day`}>
        {data.map((d) => {
          const v = Number(d[valueKey]) || 0;
          const s = secondaryKey ? Number(d[secondaryKey]) || 0 : 0;
          return (
            <div
              key={String(d.date)}
              className="group relative flex-1 h-full flex flex-col justify-end"
              title={`${d.date}: ${v} ${valueKey}${secondaryKey ? `, ${s} ${secondaryKey}` : ""}`}
            >
              <div
                className="relative w-full rounded-t-sm bg-primary/80 group-hover:bg-primary transition-colors"
                style={{ height: `${(v / max) * 100}%`, minHeight: v ? 2 : 0 }}
              >
                {secondaryKey && (
                  <div
                    className="absolute bottom-0 left-0 right-0 rounded-t-sm bg-primary-foreground/30"
                    style={{ height: v ? `${(s / v) * 100}%` : 0 }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span>{first}</span>
        <span>{last}</span>
      </div>
    </div>
  );
}
