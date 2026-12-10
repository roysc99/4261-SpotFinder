import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Gzip buffers server-sent events; the live stream must reach the browser unbuffered.
  compress: false,
  poweredByHeader: false,
};

export default nextConfig;
