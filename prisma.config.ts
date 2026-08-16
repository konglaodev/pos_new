import { defineConfig, env } from "prisma/config";

// Prisma 7 evaluates this before anything else and no longer reads .env itself.
try {
  process.loadEnvFile(".env.local");
} catch {
  // Fine in CI, where the variable is already in the environment.
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: { url: env("DATABASE_URL") },
});
