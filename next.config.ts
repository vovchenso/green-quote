import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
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
