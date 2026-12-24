import { signOut } from "@/auth";

/** Clears the session cookie of a banned or deleted user, then shows the reason on /login. */
export async function GET() {
  await signOut({ redirectTo: "/login?error=AccessDenied" });
}
