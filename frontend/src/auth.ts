import NextAuth, { CredentialsSignin } from "next-auth";
import type { Account } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";

import { getMe, loginWithPassword, syncUser } from "@/lib/api";
import { BackendError } from "@/lib/backend";
import { clientIp } from "@/lib/request";
import type { Role, User } from "@/lib/types";

/** Our claims inside NextAuth's encrypted session JWT. */
type AppToken = { uid?: string; role?: Role; syncedAt?: number };

/**
 * NextAuth (Auth.js v5) with Google OAuth plus email/password, and *JWT
 * sessions*: no database adapter. Users and password hashes are stored by our
 * own backend. On sign-in we put the user's id and role into the encrypted
 * session cookie.
 *
 * Google is enabled when AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET are set.
 * Email/password is always on.
 */

export const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

/** Re-check role and ban status with the backend at most this often. */
const ROLE_REFRESH_MS = 5 * 60 * 1000;

/** The same `account` object is passed to signIn() and then jwt() within one request. */
const syncedByAccount = new WeakMap<Account, User>();

// The `code` of these errors reaches the sign-in form, which shows a specific message.
class EmailUnverified extends CredentialsSignin {
  code = "email_unverified";
}
class AccountSuspended extends CredentialsSignin {
  code = "suspended";
}
class RateLimited extends CredentialsSignin {
  code = "rate_limited";
}

const credentials = Credentials({
  credentials: { email: { type: "email" }, password: { type: "password" } },
  async authorize(input, request) {
    const email = typeof input?.email === "string" ? input.email : "";
    const password = typeof input?.password === "string" ? input.password : "";
    if (!email || !password) return null;
    try {
      const user = await loginWithPassword({ email, password, ip: clientIp(request.headers) });
      return { id: user.id, email: user.email, name: user.name, image: user.image, role: user.role } as never;
    } catch (err) {
      if (err instanceof BackendError) {
        if (err.code === "email_unverified") throw new EmailUnverified();
        if (err.code === "account_suspended") throw new AccountSuspended();
        if (err.status === 429) throw new RateLimited();
        if (err.status === 401) return null; // wrong email or password
      }
      throw err;
    }
  },
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [...(googleEnabled ? [Google] : []), credentials],
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/login", error: "/login" },
  trustHost: true,
  logger: {
    // A failed password attempt is routine, not a server error.
    error(error) {
      if ((error as { type?: string }).type === "CredentialsSignin") return;
      console.error(error);
    },
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (!account) return false;
      if (account.provider === "credentials") return true; // authorize() already checked everything
      const synced = await syncUser({
        provider: account.provider,
        provider_account_id: account.providerAccountId,
        email: user.email ?? (profile?.email as string | undefined) ?? null,
        // Only a provider-verified email may link to an existing account with the same address.
        email_verified: profile?.email_verified === true,
        name: user.name ?? null,
        image: user.image ?? null,
      });
      if (synced.status === "banned") return "/login?error=AccessDenied";
      syncedByAccount.set(account, synced);
      return true;
    },

    async jwt({ token: rawToken, account, user }) {
      const token = rawToken as typeof rawToken & AppToken;
      if (account?.provider === "credentials" && user) {
        const u = user as typeof user & { role?: Role };
        token.uid = u.id;
        token.role = u.role ?? "user";
        token.syncedAt = Date.now();
        return token;
      }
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
