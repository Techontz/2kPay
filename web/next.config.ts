import type { NextConfig } from "next";

// Origin of the Laravel API. Browser calls go to /api/* and are proxied here.
const API_ORIGIN = process.env.TWOK_API_ORIGIN ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  // Self-contained server for the container image (web/Dockerfile).
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    // Short payment links: /p/{code} -> hosted checkout.
    return [{ source: "/p/:code", destination: "/pay/:code", permanent: false }];
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_ORIGIN}/:path*` }];
  },
};

export default nextConfig;
