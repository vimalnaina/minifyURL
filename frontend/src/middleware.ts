export { auth as middleware } from "@/auth";

export const config = {
  // Node.js runtime (stable since Next 15.5): same runtime as the rest of the app,
  // so jose and fetch behave identically everywhere.
  runtime: "nodejs",
  // Runs only on these paths. It deliberately does NOT run on short-link
  // redirects (/[code]), the hottest path, so they pay no auth overhead.
  // "/" is included so the session cookie is refreshed (role re-check) when users land on the homepage.
  matcher: ["/", "/dashboard/:path*", "/admin/:path*"],
};
