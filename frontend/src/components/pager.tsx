import Link from "next/link";

import { Button } from "@/components/ui/button";

/** Cursor pagination: DynamoDB pages forward with LastEvaluatedKey, so we offer "first page" and "next page". */
export function Pager({ basePath, cursor, nextCursor, extra = "" }: { basePath: string; cursor?: string; nextCursor: string | null; extra?: string }) {
  if (!cursor && !nextCursor) return null;
  return (
    <div className="flex justify-end gap-2">
      {cursor && (
        <Button asChild variant="outline" size="sm">
          <Link href={`${basePath}${extra ? `?${extra}` : ""}`}>First page</Link>
        </Button>
      )}
      {nextCursor && (
        <Button asChild variant="outline" size="sm">
          <Link href={`${basePath}?cursor=${encodeURIComponent(nextCursor)}${extra ? `&${extra}` : ""}`}>Next page</Link>
        </Button>
      )}
    </div>
  );
}
