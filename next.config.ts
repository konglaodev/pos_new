import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // exceljs is a large CJS package that only runs on the server, and Prisma's
  // engine must not be bundled. Nothing here needs a native SQLite module any
  // more, which is what makes the app deployable to serverless hosts.
  serverExternalPackages: ["exceljs", "@prisma/client", "@prisma/adapter-pg"],
};

export default nextConfig;
