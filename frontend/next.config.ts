import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    // Browsers still request /favicon.ico directly. Serve the SVG icon instead
    // of letting the request fall through to the /[code] short-link route.
    return [{ source: "/favicon.ico", destination: "/icon.svg" }];
  },
};

export default nextConfig;
