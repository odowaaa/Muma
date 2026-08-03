import { z } from "zod";
import { PLATFORM_VALUES } from "./enums";

/**
 * Shape of Team.settings (see packages/database/prisma/schema.prisma).
 * Shared between apps/web (the settings form) and apps/worker (the daily
 * orchestrators) so both read/write it identically.
 */
export const teamAutomationSettingsSchema = z.object({
  focusTopics: z.array(z.string()).default([]),
  platforms: z.array(z.enum(PLATFORM_VALUES)).default([]),
  postsPerPlatformPerDay: z.number().int().min(1).max(10).default(1),
});

export type TeamAutomationSettings = z.infer<typeof teamAutomationSettingsSchema>;

/** Returns null for teams that haven't configured automation yet (or have invalid settings). */
export function parseTeamAutomationSettings(raw: unknown): TeamAutomationSettings | null {
  if (!raw || typeof raw !== "object") return null;
  const parsed = teamAutomationSettingsSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
