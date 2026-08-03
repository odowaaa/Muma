import type { Job } from "bullmq";
import { PublishingAgent } from "@muma/agents";
import type { PublishingAgentInput } from "@muma/types";

export async function processPublishingJob(job: Job<PublishingAgentInput>) {
  return new PublishingAgent().run(job.data, { teamId: job.data.teamId });
}
