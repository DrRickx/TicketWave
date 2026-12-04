import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z.coerce.number().default(3000),
  JWT_ACCESS_SECRET: z.string().min(32, "Use at least 32 characters"),
  JWT_TTL_SEC: z.coerce.number().default(15 * 60), // access: 15 min
  REFRESH_TTL_SEC: z.coerce.number().default(7 * 24 * 3600), // refresh: 7 days
  SESSION_MAX_TTL_SEC: z.coerce.number().default(90 * 24 * 3600), // absolute cap
  ALLOWED_ORIGINS: z
    .string()
    .transform((s) => s.split(",").map((o) => o.trim())),
});

// Crash if the env if config is wrong
export const env = schema.parse(process.env);
