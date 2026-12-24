import { AppHeader } from "@/components/app-header";
import { requireUser } from "@/lib/session";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="min-h-screen bg-muted/20">
      <AppHeader user={user} active="dashboard" />
      <main className="container mx-auto px-4 py-8 space-y-6">{children}</main>
    </div>
  );
}
