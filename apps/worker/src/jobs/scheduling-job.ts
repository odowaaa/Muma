import type { Job } from "bullmq";
import { SchedulingAgent } from "@muma/agents";
import type { SchedulingAgentInput } from "@muma/types";
import { getQueue, QUEUE_NAMES } from "../queues";

export async function processSchedulingJob(job: Job<SchedulingAgentInput>) {
  const output = await new SchedulingAgent().run(job.data, { teamId: job.data.teamId });

  const delay = Math.max(0, new Date(output.scheduledFor).getTime() - Date.now());
  await getQueue(QUEUE_NAMES.publishing).add(
    "publish-post",
    { teamId: job.data.teamId, scheduledPostId: output.scheduledPostId },
    { delay, jobId: `publish-${output.scheduledPostId}` },
  );

  return output;
}
