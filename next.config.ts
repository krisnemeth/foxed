import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

// Lets an iPhone or iPad on the same Wi-Fi load the dev server.
const lan = Object.values(networkInterfaces()).flat()
  .filter((n) => n?.family === "IPv4" && !n.internal).map((n) => n!.address);

const nextConfig: NextConfig = {
  allowedDevOrigins: lan,
  // The badge sits right on top of the tab bar and page footer.
  devIndicators: false,
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
