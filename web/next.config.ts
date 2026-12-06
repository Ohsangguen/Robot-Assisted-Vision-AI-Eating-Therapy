import type { NextConfig } from "next";

// The app server on the owner's PC (scripts/server/serve.mjs) builds into its own folder and runs with `next start`.
// `npm run dev:real` is the dev server with the same real data (MEALO_SERVER=1): it keeps the ordinary .next folder.
const nextConfig = (phase: string): NextConfig =>
  process.env.MEALO_SERVER && phase !== "phase-development-server" ? { distDir: ".next-app" } : phase === "phase-development-server" ? {} : { output: "standalone" as const };

export default nextConfig;
