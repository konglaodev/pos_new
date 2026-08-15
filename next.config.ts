import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // better-sqlite3 is a native module; exceljs is a large CJS package.
  // Neither needs bundling — they only ever run on the server.
  serverExternalPackages: ["better-sqlite3", "exceljs"],
};

export default nextConfig;
