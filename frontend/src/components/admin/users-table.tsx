"use client";

import { useTransition } from "react";

import { adminUpdateUserAction } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { formatDate } from "@/lib/format";
import type { Role, User, UserStatus } from "@/lib/types";

export function UsersTable({ users, currentUserId }: { users: User[]; currentUserId: string }) {
  if (users.length === 0) return <p className="text-muted-foreground">No users yet.</p>;
  return (
    <div className="rounded-xl border bg-card overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b bg-muted/40 text-left text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-medium">User</th>
            <th className="px-4 py-3 font-medium">Role</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Joined</th>
            <th className="px-4 py-3 font-medium">Last sign-in</th>
            <th className="px-4 py-3 font-medium text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <UserRow key={u.id} user={u} isSelf={u.id === currentUserId} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function UserRow({ user, isSelf }: { user: User; isSelf: boolean }) {
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();

  const update = (patch: { role?: Role; status?: UserStatus }, success: string) =>
    startTransition(async () => {
      const r = await adminUpdateUserAction(user.id, patch);
      toast(r.ok ? { title: success } : { title: "Update failed", description: r.error, variant: "destructive" });
    });

  return (
    <tr className={`border-b last:border-0 ${pending ? "opacity-50" : ""}`}>
      <td className="px-4 py-3">
        <div className="font-medium">{user.name ?? "—"} {isSelf && <span className="text-xs text-muted-foreground">(you)</span>}</div>
        <div className="text-xs text-muted-foreground">{user.email ?? user.id}</div>
      </td>
      <td className="px-4 py-3">
        <span className={`rounded px-2 py-0.5 text-xs ${user.role === "admin" ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{user.role}</span>
      </td>
      <td className="px-4 py-3">
        <span className={`rounded px-2 py-0.5 text-xs ${user.status === "banned" ? "bg-destructive/10 text-destructive" : "bg-muted"}`}>{user.status}</span>
      </td>
      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{formatDate(user.created_at)}</td>
      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{formatDate(user.last_login_at)}</td>
      <td className="px-4 py-3">
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={pending || isSelf}
            onClick={() =>
              update({ role: user.role === "admin" ? "user" : "admin" }, user.role === "admin" ? "Admin removed" : "Promoted to admin")
            }
          >
            {user.role === "admin" ? "Remove admin" : "Make admin"}
          </Button>
          <Button
            variant={user.status === "banned" ? "outline" : "destructive"}
            size="sm"
            disabled={pending || isSelf}
            onClick={() => {
              if (user.status === "banned") update({ status: "active" }, "User reactivated");
              else if (confirm(`Suspend ${user.email ?? user.name ?? "this user"}? They will be signed out and blocked.`))
                update({ status: "banned" }, "User suspended");
            }}
          >
            {user.status === "banned" ? "Unban" : "Ban"}
          </Button>
        </div>
      </td>
    </tr>
  );
}
