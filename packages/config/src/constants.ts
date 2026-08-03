export const PLATFORMS = [
  "YOUTUBE",
  "YOUTUBE_SHORTS",
  "TIKTOK",
  "INSTAGRAM",
  "FACEBOOK",
  "THREADS",
  "X",
  "LINKEDIN",
  "PINTEREST",
  "TELEGRAM",
  "WHATSAPP",
  "DISCORD",
] as const;

export const CONTENT_CATEGORIES = [
  "EDUCATIONAL",
  "MOTIVATIONAL",
  "HISTORY",
  "AI",
  "ENGLISH_LESSONS",
  "TECHNOLOGY",
  "BUSINESS",
  "INSPIRATIONAL",
  "STORYTELLING",
] as const;

/**
 * Default "best posting time" heuristics per platform, in UTC hours
 * (0-23). Used by the Scheduling Agent until enough first-party
 * analytics exist for the Learning Agent to compute per-team times.
 */
export const DEFAULT_BEST_POSTING_HOURS_UTC: Record<(typeof PLATFORMS)[number], number[]> = {
  YOUTUBE: [15, 20],
  YOUTUBE_SHORTS: [13, 18],
  TIKTOK: [11, 19, 22],
  INSTAGRAM: [14, 17],
  FACEBOOK: [13, 16],
  THREADS: [12, 18],
  X: [13, 17, 21],
  LINKEDIN: [13, 15],
  PINTEREST: [14, 21],
  TELEGRAM: [9, 18],
  WHATSAPP: [10, 19],
  DISCORD: [17, 21],
};

export const RATE_LIMIT_DEFAULTS = {
  windowMs: 60_000,
  maxRequests: 100,
};
