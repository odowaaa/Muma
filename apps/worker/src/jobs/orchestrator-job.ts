import type { Job } from "bullmq";
import { prisma, Prisma, type Team } from "@muma/database";
import { createLogger } from "@muma/config";
import { parseTeamAutomationSettings, type TeamAutomationSettings } from "@muma/types";
import { getQueue, QUEUE_NAMES } from "../queues";

const logger = createLogger("orchestrator");

interface OptedInTeam {
  team: Team;
  settings: TeamAutomationSettings;
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

async function getAutomationOptedInTeams(): Promise<OptedInTeam[]> {
  const teams = await prisma.team.findMany({ where: { settings: { not: Prisma.DbNull } } });
  const result: OptedInTeam[] = [];
  for (const team of teams) {
    const settings = parseTeamAutomationSettings(team.settings);
    if (settings) result.push({ team, settings });
  }
  return result;
}

/** Fans out a daily research job to every team that has opted into automation. */
export async function processDailyResearchOrchestrator(_job: Job) {
  const opted = await getAutomationOptedInTeams();
  const researchQueue = getQueue(QUEUE_NAMES.research);

  for (const { team, settings } of opted) {
    await researchQueue.add("daily-research", { teamId: team.id, focusTopics: settings.focusTopics });
  }

  logger.info({ dispatched: opted.length }, "daily research orchestrator dispatched jobs");
  return { dispatched: opted.length };
}

/** Fans out a weekly content plan (rolling 7 days) to every team that has opted into automation. */
export async function processDailyContentPlanningOrchestrator(_job: Job) {
  const opted = (await getAutomationOptedInTeams()).filter((t) => t.settings.platforms.length > 0);
  const contentPlanningQueue = getQueue(QUEUE_NAMES.contentPlanning);

  const startDate = new Date();
  const endDate = new Date();
  endDate.setUTCDate(endDate.getUTCDate() + 6);

  for (const { team, settings } of opted) {
    await contentPlanningQueue.add("daily-content-planning", {
      teamId: team.id,
      startDate: toIsoDate(startDate),
      endDate: toIsoDate(endDate),
      platforms: settings.platforms,
      postsPerPlatformPerDay: settings.postsPerPlatformPerDay,
    });
  }

  logger.info({ dispatched: opted.length }, "daily content planning orchestrator dispatched jobs");
  return { dispatched: opted.length };
}

/** Polls platform analytics for every opted-in team's recently published posts. */
export async function processAnalyticsOrchestrator(_job: Job) {
  const opted = await getAutomationOptedInTeams();
  const analyticsQueue = getQueue(QUEUE_NAMES.analytics);

  for (const { team } of opted) {
    await analyticsQueue.add("poll-analytics", { teamId: team.id });
  }

  logger.info({ dispatched: opted.length }, "analytics orchestrator dispatched jobs");
  return { dispatched: opted.length };
}

/** Runs the Learning Agent for every opted-in team, after analytics has had a chance to update. */
export async function processDailyLearningOrchestrator(_job: Job) {
  const opted = await getAutomationOptedInTeams();
  const learningQueue = getQueue(QUEUE_NAMES.learning);

  for (const { team } of opted) {
    await learningQueue.add("daily-learning", { teamId: team.id });
  }

  logger.info({ dispatched: opted.length }, "daily learning orchestrator dispatched jobs");
  return { dispatched: opted.length };
}

/** Sends the report notification (daily/weekly/monthly) for every opted-in team. */
async function processNotificationOrchestrator(period: "daily" | "weekly" | "monthly") {
  const opted = await getAutomationOptedInTeams();
  const notificationQueue = getQueue(QUEUE_NAMES.notification);

  for (const { team } of opted) {
    await notificationQueue.add(`${period}-notification`, { teamId: team.id, period });
  }

  logger.info({ dispatched: opted.length, period }, "notification orchestrator dispatched jobs");
  return { dispatched: opted.length };
}

export async function processDailyNotificationOrchestrator(_job: Job) {
  return processNotificationOrchestrator("daily");
}

export async function processWeeklyNotificationOrchestrator(_job: Job) {
  return processNotificationOrchestrator("weekly");
}

export async function processMonthlyNotificationOrchestrator(_job: Job) {
  return processNotificationOrchestrator("monthly");
}
