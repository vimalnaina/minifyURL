import type { Metadata } from "next";

import { CreateLinkForm } from "@/components/dashboard/create-link-form";
import { LinksTable } from "@/components/dashboard/links-table";
import { Pager } from "@/components/pager";
import { listMyLinks } from "@/lib/api";
import { guard, requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "My links · MinifyURL" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ cursor?: string }> }) {
  const user = await requireUser();
  const { cursor } = await searchParams;
  const page = await guard(listMyLinks(user.id, cursor));

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">My links</h1>
        <p className="text-muted-foreground">Create, share and track your short links.</p>
      </div>
      <CreateLinkForm />
      <LinksTable links={page.items} />
      <Pager basePath="/dashboard" cursor={cursor} nextCursor={page.next_cursor} />
    </>
  );
}
