import type { Job } from "bullmq";
import { NotificationAgent } from "@muma/agents";
import type { NotificationAgentInput } from "@muma/types";

export async function processNotificationJob(job: Job<NotificationAgentInput>) {
  return new NotificationAgent().run(job.data, { teamId: job.data.teamId });
}
