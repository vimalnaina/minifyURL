import type { Metadata } from "next";

import { LinksTable } from "@/components/dashboard/links-table";
import { Pager } from "@/components/pager";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminListLinks } from "@/lib/api";
import { guard, requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Links · Admin · MinifyURL" };

export default async function AdminLinksPage({ searchParams }: { searchParams: Promise<{ cursor?: string; code?: string }> }) {
  const admin = await requireAdmin();
  const { cursor, code } = await searchParams;
  const page = await guard(adminListLinks(admin.id, cursor, code));

  return (
    <>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Links</h1>
          <p className="text-muted-foreground">Every link on the platform, newest first. Disable or delete abusive ones.</p>
        </div>
        <form className="flex gap-2" action="/admin/links">
          <Input name="code" placeholder="Find by code" defaultValue={code} className="w-48" />
          <Button type="submit" variant="outline">Search</Button>
        </form>
      </div>
      <LinksTable links={page.items} showOwner />
      <Pager basePath="/admin/links" cursor={cursor} nextCursor={page.next_cursor} />
    </>
  );
}
