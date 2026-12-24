import NextAuth from "next-auth";
import type { Account } from "next-auth";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";

import { getMe, syncUser } from "@/lib/api";
import { BackendError } from "@/lib/backend";
import type { Role, User } from "@/lib/types";

/** Our claims inside NextAuth's encrypted session JWT. */
type AppToken = { uid?: string; role?: Role; syncedAt?: number };

/**
 * NextAuth (Auth.js v5) with OAuth providers and *JWT sessions*: no database
 * adapter. Users are stored by our own backend instead. On sign-in we upsert
 * the user there (POST /v1/auth/sync) and copy their id and role into the
 * encrypted session cookie.
 *
 * Providers are enabled only when their env vars are set:
 *   AUTH_GITHUB_ID / AUTH_GITHUB_SECRET, AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET
 */

export const enabledProviders = [
  ...(process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET ? [{ id: "github", name: "GitHub" }] : []),
  ...(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET ? [{ id: "google", name: "Google" }] : []),
];

/** Re-check role and ban status with the backend at most this often. */
const ROLE_REFRESH_MS = 5 * 60 * 1000;

/** The same `account` object is passed to signIn() and then jwt() within one request. */
const syncedByAccount = new WeakMap<Account, User>();

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    ...(enabledProviders.some((p) => p.id === "github") ? [GitHub] : []),
    ...(enabledProviders.some((p) => p.id === "google") ? [Google] : []),
  ],
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/login", error: "/login" },
  trustHost: true,
  callbacks: {
    async signIn({ user, account, profile }) {
      if (!account) return false;
      const synced = await syncUser({
        provider: account.provider,
        provider_account_id: account.providerAccountId,
        email: user.email ?? (profile?.email as string | undefined) ?? null,
        name: user.name ?? null,
        image: user.image ?? null,
      });
      if (synced.status === "banned") return "/login?error=AccessDenied";
      syncedByAccount.set(account, synced);
      return true;
    },

    async jwt({ token: rawToken, account, user }) {
      const token = rawToken as typeof rawToken & AppToken;
      if (account) {
        const synced =
          syncedByAccount.get(account) ??
          (await syncUser({
            provider: account.provider,
            provider_account_id: account.providerAccountId,
            email: user?.email ?? null,
            name: user?.name ?? null,
            image: user?.image ?? null,
          }));
        token.uid = synced.id;
        token.role = synced.role;
        token.syncedAt = Date.now();
        return token;
      }

      // The cookie may hold an old role. Refresh it now and then, so that a
      // demotion or a ban reaches the UI as well. The backend re-checks the
      // role from the database on every request regardless.
      if (token.uid && Date.now() - (token.syncedAt ?? 0) > ROLE_REFRESH_MS) {
        try {
          const me = await getMe(token.uid);
          token.role = me.role;
          token.syncedAt = Date.now();
        } catch (err) {
          if (err instanceof BackendError && err.endsSession) {
            return null; // banned or deleted: drop the session
          }
          // Backend unreachable: keep the current token and retry next time.
        }
      }
      return token;
    },

    session({ session, token: rawToken }) {
      const token = rawToken as typeof rawToken & AppToken;
      if (token.uid) {
        session.user.id = token.uid;
        session.user.role = token.role ?? "user";
      }
      return session;
    },

    // Runs in middleware (src/middleware.ts): a first, cheap gate. The pages
    // and the backend check again, because middleware alone is not a security
    // boundary (see CVE-2025-29927).
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      if (pathname.startsWith("/admin")) {
        if (!auth?.user) return false;
        if (auth.user.role !== "admin") return Response.redirect(new URL("/dashboard", request.nextUrl));
      }
      if (pathname.startsWith("/dashboard")) return !!auth?.user;
      return true;
    },
  },
});
