import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Keep AGENTS.md hand-written: next dev would otherwise insert its own block on every start.
  agentRules: false,
  serverExternalPackages: ["pino"],
  // Read from disk at runtime by the PDF renderer, so file tracing can't discover them.
  outputFileTracingIncludes: {
    "/api/quotes/[id]/pdf": ["./src/features/quotes/pdf/fonts/*"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Only frame-ancestors: a full CSP would need nonces for Next.js's inline scripts.
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
  experimental: {
    authInterrupts: true,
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
