import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Dev binds every interface, so the browser at 127.0.0.1 is a different host than localhost.
  allowedDevOrigins: ["127.0.0.1"],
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
};

export default nextConfig;
