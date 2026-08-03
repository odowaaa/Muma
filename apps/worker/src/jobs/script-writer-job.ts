import type { Job } from "bullmq";
import { ScriptWriterAgent } from "@muma/agents";
import type { ScriptWriterAgentInput } from "@muma/types";

export async function processScriptWriterJob(job: Job<ScriptWriterAgentInput>) {
  return new ScriptWriterAgent().run(job.data, { teamId: job.data.teamId });
}
