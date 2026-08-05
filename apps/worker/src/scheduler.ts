import { createLogger } from "@muma/config";
import { getQueue, QUEUE_NAMES } from "./queues";

const logger = createLogger("scheduler");

/**
 * Registers the recurring orchestrator jobs. Uses a fixed jobId per job name
 * so re-running this on every worker boot is idempotent (BullMQ won't
 * duplicate a repeatable job with the same id + pattern).
 *
 * All of these gate on Team.settings being configured (see
 * apps/web's Settings > Automation form) — a team that hasn't opted in
 * simply isn't included in any fan-out. Content Planning cascades into
 * script drafting (jobs/content-planning-job.ts), and Scheduling cascades
 * into a delayed Publishing job (jobs/scheduling-job.ts) — those two
 * agents aren't on a direct cron themselves, they're invoked from the
 * dashboard/chat once a script exists and a social account is connected.
 */
export async function registerRecurringJobs(): Promise<void> {
  const orchestratorQueue = getQueue(QUEUE_NAMES.orchestrator);

  await orchestratorQueue.add(
    "daily-research",
    {},
    { repeat: { pattern: "0 6 * * *", tz: "UTC" }, jobId: "daily-research-orchestrator" },
  );

  await orchestratorQueue.add(
    "daily-content-planning",
    {},
    { repeat: { pattern: "30 6 * * *", tz: "UTC" }, jobId: "daily-content-planning-orchestrator" },
  );

  await orchestratorQueue.add(
    "poll-analytics",
    {},
    { repeat: { pattern: "0 */6 * * *", tz: "UTC" }, jobId: "analytics-orchestrator" },
  );

  await orchestratorQueue.add(
    "daily-learning",
    {},
    { repeat: { pattern: "0 7 * * *", tz: "UTC" }, jobId: "daily-learning-orchestrator" },
  );

  await orchestratorQueue.add(
    "daily-notification",
    {},
    { repeat: { pattern: "0 8 * * *", tz: "UTC" }, jobId: "daily-notification-orchestrator" },
  );

  await orchestratorQueue.add(
    "weekly-notification",
    {},
    { repeat: { pattern: "0 9 * * 1", tz: "UTC" }, jobId: "weekly-notification-orchestrator" },
  );

  await orchestratorQueue.add(
    "monthly-notification",
    {},
    { repeat: { pattern: "0 9 1 * *", tz: "UTC" }, jobId: "monthly-notification-orchestrator" },
  );

  logger.info(
    "registered recurring orchestrator jobs: research 06:00 UTC, content planning 06:30 UTC, " +
      "analytics every 6h, learning 07:00 UTC, notification 08:00 UTC daily / Mondays 09:00 UTC weekly / " +
      "1st-of-month 09:00 UTC monthly",
  );
}
