import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

// Pages get a nonce-based CSP from src/proxy.ts. API responses (JSON, PDF, PNG, CSV) never need scripts.
const apiHeaders = [{ key: "Content-Security-Policy", value: "default-src 'none'; frame-ancestors 'none'; sandbox" }];

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
    serverActions: { bodySizeLimit: "5mb" },
  },
  // The app is dynamic and authenticated end to end; the previous (non Cache Components)
  // model keeps data access simple and explicit.
  cacheComponents: false,
  partialPrefetching: false,
  serverExternalPackages: ["pg", "pdf-lib", "@pdf-lib/fontkit"],
  // Keep client-side Server Action references aligned with the active deployment during rollouts.
  deploymentId: process.env.NEXT_DEPLOYMENT_ID || process.env.VERCEL_DEPLOYMENT_ID,
  outputFileTracingIncludes: {
    "/api/**": ["./src/assets/fonts/**"],
    "/certificates": ["./src/assets/fonts/**"],
    "/certificates/**": ["./src/assets/fonts/**"],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/api/:path*", headers: apiHeaders },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
