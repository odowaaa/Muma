import type { Job } from "bullmq";
import { ResearchAgent } from "@muma/agents";
import type { ResearchAgentInput } from "@muma/types";

export async function processResearchJob(job: Job<ResearchAgentInput>) {
  return new ResearchAgent().run(job.data, { teamId: job.data.teamId });
}
