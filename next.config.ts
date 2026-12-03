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
