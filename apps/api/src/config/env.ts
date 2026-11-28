
import { fileURLToPath } from "node:url";
import { config } from "dotenv";

// npm workspaces run the API with apps/api as the working directory, so
// also load the repo-root .env. The first file wins, and variables that are
// already set in the environment are never overridden.
config({
  path: [
    ".env",
    fileURLToPath(new URL("../../../../.env", import.meta.url))
  ]
});
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  API_PORT: z.coerce.number().int().positive().default(4000),

  DATABASE_URL: z.string().min(1),

  WEB_ORIGIN: z.string().url(),

  JWT_SECRET: z.string().min(32),

  JWT_EXPIRES_IN: z.string().default("1d"),

  GEMINI_API_KEY: z.string().optional(),

  GEMINI_MODEL: z.string().optional()
});

export const env = envSchema.parse(process.env);

