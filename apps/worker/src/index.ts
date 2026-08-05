import { Worker, type Job } from "bullmq";
import { createLogger } from "@muma/config";
import { getRedisConnectionOptions } from "./redis";
import { QUEUE_NAMES, closeAllQueues } from "./queues";
import { registerRecurringJobs } from "./scheduler";
import { processResearchJob } from "./jobs/research-job";
import { processContentPlanningJob } from "./jobs/content-planning-job";
import { processScriptWriterJob } from "./jobs/script-writer-job";
import { processImageJob } from "./jobs/image-job";
import { processVoiceJob } from "./jobs/voice-job";
import { processSchedulingJob } from "./jobs/scheduling-job";
import { processPublishingJob } from "./jobs/publishing-job";
import { processAnalyticsJob } from "./jobs/analytics-job";
import { processLearningJob } from "./jobs/learning-job";
import { processNotificationJob } from "./jobs/notification-job";
import {
  processAnalyticsOrchestrator,
  processDailyContentPlanningOrchestrator,
  processDailyLearningOrchestrator,
  processDailyNotificationOrchestrator,
  processDailyResearchOrchestrator,
  processMonthlyNotificationOrchestrator,
  processWeeklyNotificationOrchestrator,
} from "./jobs/orchestrator-job";

const logger = createLogger("worker");
const connection = getRedisConnectionOptions();

async function processOrchestratorJob(job: Job) {
  switch (job.name) {
    case "daily-research":
      return processDailyResearchOrchestrator(job);
    case "daily-content-planning":
      return processDailyContentPlanningOrchestrator(job);
    case "poll-analytics":
      return processAnalyticsOrchestrator(job);
    case "daily-learning":
      return processDailyLearningOrchestrator(job);
    case "daily-notification":
      return processDailyNotificationOrchestrator(job);
    case "weekly-notification":
      return processWeeklyNotificationOrchestrator(job);
    case "monthly-notification":
      return processMonthlyNotificationOrchestrator(job);
    default:
      throw new Error(`Unknown orchestrator job: ${job.name}`);
  }
}

const workers = [
  new Worker(QUEUE_NAMES.research, processResearchJob, { connection, concurrency: 2 }),
  new Worker(QUEUE_NAMES.contentPlanning, processContentPlanningJob, { connection, concurrency: 2 }),
  new Worker(QUEUE_NAMES.scriptWriter, processScriptWriterJob, { connection, concurrency: 4 }),
  new Worker(QUEUE_NAMES.image, processImageJob, { connection, concurrency: 2 }),
  new Worker(QUEUE_NAMES.voice, processVoiceJob, { connection, concurrency: 2 }),
  new Worker(QUEUE_NAMES.scheduling, processSchedulingJob, { connection, concurrency: 4 }),
  new Worker(QUEUE_NAMES.publishing, processPublishingJob, { connection, concurrency: 4 }),
  new Worker(QUEUE_NAMES.analytics, processAnalyticsJob, { connection, concurrency: 2 }),
  new Worker(QUEUE_NAMES.learning, processLearningJob, { connection, concurrency: 1 }),
  new Worker(QUEUE_NAMES.notification, processNotificationJob, { connection, concurrency: 2 }),
  new Worker(QUEUE_NAMES.orchestrator, processOrchestratorJob, { connection, concurrency: 1 }),
];

for (const worker of workers) {
  worker.on("completed", (job) => logger.info({ queue: worker.name, jobId: job.id }, "job completed"));
  worker.on("failed", (job, error) =>
    logger.error({ queue: worker.name, jobId: job?.id, error: error.message }, "job failed"),
  );
}

async function main() {
  await registerRecurringJobs();
  logger.info("worker started");
}

main().catch((error) => {
  logger.error({ error }, "worker failed to start");
  process.exit(1);
});

async function shutdown(signal: string) {
  logger.info({ signal }, "shutting down worker");
  await Promise.all(workers.map((w) => w.close()));
  await closeAllQueues();
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
