import type { Job } from "bullmq";
import { AnalyticsAgent } from "@muma/agents";
import type { AnalyticsAgentInput } from "@muma/types";

export async function processAnalyticsJob(job: Job<AnalyticsAgentInput>) {
  return new AnalyticsAgent().run(job.data, { teamId: job.data.teamId });
}
