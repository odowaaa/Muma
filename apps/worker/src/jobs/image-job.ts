import type { Job } from "bullmq";
import { ImageAgent } from "@muma/agents";
import type { ImageAgentInput } from "@muma/types";

export async function processImageJob(job: Job<ImageAgentInput>) {
  return new ImageAgent().run(job.data, { teamId: job.data.teamId });
}
