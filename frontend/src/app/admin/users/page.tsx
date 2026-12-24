import type { Metadata } from "next";

import { UsersTable } from "@/components/admin/users-table";
import { Pager } from "@/components/pager";
import { adminListUsers } from "@/lib/api";
import { guard, requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Users · Admin · MinifyURL" };

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ cursor?: string }> }) {
  const admin = await requireAdmin();
  const { cursor } = await searchParams;
  const page = await guard(adminListUsers(admin.id, cursor));
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">Users</h1>
        <p className="text-muted-foreground">Promote admins and suspend abusive accounts. Changes apply immediately.</p>
      </div>
      <UsersTable users={page.items} currentUserId={admin.id} />
      <Pager basePath="/admin/users" cursor={cursor} nextCursor={page.next_cursor} />
    </>
  );
}
