import type { Job } from "bullmq";
import { LearningAgent } from "@muma/agents";
import type { LearningAgentInput } from "@muma/types";

export async function processLearningJob(job: Job<LearningAgentInput>) {
  return new LearningAgent().run(job.data, { teamId: job.data.teamId });
}
