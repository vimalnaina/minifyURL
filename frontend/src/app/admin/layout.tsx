import Link from "next/link";

import { AppHeader } from "@/components/app-header";
import { requireAdmin } from "@/lib/session";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  return (
    <div className="min-h-screen bg-muted/20">
      <AppHeader user={user} active="admin" />
      <div className="border-b bg-background">
        <nav className="container mx-auto px-4 flex gap-6 text-sm">
          {[
            ["/admin", "Overview"],
            ["/admin/users", "Users"],
            ["/admin/links", "Links"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="py-3 text-foreground/70 hover:text-foreground">
              {label}
            </Link>
          ))}
        </nav>
      </div>
      <main className="container mx-auto px-4 py-8 space-y-6">{children}</main>
    </div>
  );
}
