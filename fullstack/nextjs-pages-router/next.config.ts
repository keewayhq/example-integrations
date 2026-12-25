import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // API routes live under /api. This keeps the webhook address the same as in the other samples.
  rewrites: async () => [{ source: "/webhooks/keeway", destination: "/api/webhooks/keeway" }],
};

export default nextConfig;
