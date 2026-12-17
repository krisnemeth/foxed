import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

// Lets an iPhone or iPad on the same Wi-Fi load the dev server.
const lan = Object.values(networkInterfaces()).flat()
  .filter((n) => n?.family === "IPv4" && !n.internal).map((n) => n!.address);

const nextConfig: NextConfig = {
  allowedDevOrigins: lan,
  // The badge sits right on top of the tab bar and page footer.
  devIndicators: false,
  // The voice model is read from disk, and its runtime is loaded by name, so the build can't see either by itself. The server runs Linux.
  outputFileTracingIncludes: { "/api/say": ["./.voice/*", "./node_modules/onnxruntime-node/bin/napi-v6/linux/x64/*"] },
  outputFileTracingExcludes: { "/api/say": ["**/onnxruntime-node/bin/napi-v6/{darwin,win32}/**", "**/onnxruntime-node/bin/napi-v6/linux/arm64/**"] },
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
