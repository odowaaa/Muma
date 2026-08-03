import { z } from "zod";

const optionalString = z.string().optional().or(z.literal("").transform(() => undefined));

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    APP_URL: z.string().url().default("http://localhost:3000"),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),

    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    REDIS_URL: z.string().min(1, "REDIS_URL is required"),

    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: optionalString,
    CLERK_SECRET_KEY: optionalString,
    CLERK_WEBHOOK_SECRET: optionalString,

    ENCRYPTION_KEY: optionalString,
    JWT_SECRET: optionalString,

    ANTHROPIC_API_KEY: optionalString,
    OPENAI_API_KEY: optionalString,
    GOOGLE_GEMINI_API_KEY: optionalString,
    LOCAL_LLM_BASE_URL: optionalString,

    STABILITY_API_KEY: optionalString,
    FLUX_API_KEY: optionalString,

    HIGGSFIELD_API_KEY: optionalString,
    RUNWAY_API_KEY: optionalString,
    KLING_API_KEY: optionalString,
    PIKA_API_KEY: optionalString,
    GOOGLE_VEO_API_KEY: optionalString,

    ELEVENLABS_API_KEY: optionalString,
    CARTESIA_API_KEY: optionalString,

    YOUTUBE_CLIENT_ID: optionalString,
    YOUTUBE_CLIENT_SECRET: optionalString,
    META_APP_ID: optionalString,
    META_APP_SECRET: optionalString,
    TIKTOK_CLIENT_KEY: optionalString,
    TIKTOK_CLIENT_SECRET: optionalString,
    X_API_KEY: optionalString,
    X_API_SECRET: optionalString,
    X_BEARER_TOKEN: optionalString,
    LINKEDIN_CLIENT_ID: optionalString,
    LINKEDIN_CLIENT_SECRET: optionalString,
    PINTEREST_APP_ID: optionalString,
    PINTEREST_APP_SECRET: optionalString,
    TELEGRAM_BOT_TOKEN: optionalString,
    DISCORD_BOT_TOKEN: optionalString,
    WHATSAPP_ACCESS_TOKEN: optionalString,

    STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
    S3_BUCKET: optionalString,
    S3_REGION: optionalString,
    S3_ACCESS_KEY_ID: optionalString,
    S3_SECRET_ACCESS_KEY: optionalString,
    GOOGLE_DRIVE_CLIENT_ID: optionalString,
    GOOGLE_DRIVE_CLIENT_SECRET: optionalString,
    DROPBOX_APP_KEY: optionalString,
    DROPBOX_APP_SECRET: optionalString,

    SMTP_HOST: optionalString,
    SMTP_PORT: z.coerce.number().default(587),
    SMTP_USER: optionalString,
    SMTP_PASSWORD: optionalString,
    NOTIFICATION_EMAIL_FROM: optionalString,
    NOTIFICATION_TELEGRAM_CHAT_ID: optionalString,
    NOTIFICATION_DISCORD_WEBHOOK_URL: optionalString,

    RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60_000),
    RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(100),
  })
  .superRefine((val, ctx) => {
    if (val.NODE_ENV === "production" && !val.ENCRYPTION_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ENCRYPTION_KEY"],
        message: "ENCRYPTION_KEY is required in production (32-byte hex string)",
      });
    }
    if (val.ENCRYPTION_KEY && !/^[0-9a-fA-F]{64}$/.test(val.ENCRYPTION_KEY)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ENCRYPTION_KEY"],
        message: "ENCRYPTION_KEY must be a 64-character hex string (32 bytes)",
      });
    }
    if (val.STORAGE_DRIVER === "s3") {
      for (const key of ["S3_BUCKET", "S3_REGION", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"] as const) {
        if (!val[key]) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [key],
            message: `${key} is required when STORAGE_DRIVER=s3`,
          });
        }
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | undefined;

/**
 * Validates and returns process.env. Throws with a readable, aggregated
 * error message on the first invalid access so misconfiguration fails fast
 * at boot rather than surfacing as a confusing runtime error deep in an
 * agent or API route.
 */
export function getEnv(): Env {
  if (cachedEnv) return cachedEnv;

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${formatted}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

/** Resets the cached env — intended for tests only. */
export function __resetEnvCacheForTests(): void {
  cachedEnv = undefined;
}
