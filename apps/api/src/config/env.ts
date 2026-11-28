
import "dotenv/config";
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

