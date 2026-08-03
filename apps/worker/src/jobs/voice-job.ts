import type { Job } from "bullmq";
import { VoiceAgent } from "@muma/agents";
import type { VoiceAgentInput } from "@muma/types";

export async function processVoiceJob(job: Job<VoiceAgentInput>) {
  return new VoiceAgent().run(job.data, { teamId: job.data.teamId });
}
