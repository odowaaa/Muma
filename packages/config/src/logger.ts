import pino from "pino";
import { getEnv } from "./env";

export function createLogger(name: string) {
  const env = getEnv();
  return pino({
    name,
    level: env.LOG_LEVEL,
    formatters: {
      level(label) {
        return { level: label };
      },
    },
    timestamp: pino.stdTimeFunctions.isoTime,
  });
}

export type Logger = ReturnType<typeof createLogger>;
