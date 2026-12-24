import Link from "next/link";
import { Link as LinkIcon } from "lucide-react";

import { ThemeToggle } from "@/components/general/theme-toggle";
import { UserMenu, type SessionUser } from "@/components/user-menu";

export function AppHeader({ user, active }: { user: SessionUser; active: "dashboard" | "admin" }) {
  const tab = (href: string, label: string, key: typeof active) => (
    <Link
      href={href}
      className={`text-sm transition-colors hover:text-primary ${active === key ? "font-semibold text-foreground" : "text-foreground/70"}`}
    >
      {label}
    </Link>
  );

  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-md">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center space-x-2">
            <LinkIcon className="h-5 w-5 text-primary" />
            <span className="font-bold text-lg">MinifyURL</span>
          </Link>
          <nav className="flex items-center gap-6">
            {tab("/dashboard", "My links", "dashboard")}
            {user.role === "admin" && tab("/admin", "Admin", "admin")}
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <UserMenu user={user} />
        </div>
      </div>
    </header>
  );
}
