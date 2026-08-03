import type { Job } from "bullmq";
import { prisma } from "@muma/database";
import { ContentPlanningAgent } from "@muma/agents";
import type { ContentPlanningAgentInput } from "@muma/types";
import { createLogger } from "@muma/config";
import { getQueue, QUEUE_NAMES } from "../queues";

const logger = createLogger("content-planning-job");

export async function processContentPlanningJob(job: Job<ContentPlanningAgentInput>) {
  const output = await new ContentPlanningAgent().run(job.data, { teamId: job.data.teamId });

  if (output.items.length === 0) {
    return output;
  }

  // createMany doesn't return row ids, so pull the just-created IDEA items back out to
  // auto-draft scripts for them (the "Generate content" step of the daily automation).
  const createdItems = await prisma.contentPlanItem.findMany({
    where: { teamId: job.data.teamId, status: "IDEA" },
    orderBy: { createdAt: "desc" },
    take: output.items.length,
  });

  const scriptQueue = getQueue(QUEUE_NAMES.scriptWriter);
  for (const item of createdItems) {
    await scriptQueue.add("write-script", {
      teamId: job.data.teamId,
      contentPlanItemId: item.id,
      platform: item.platform,
      category: item.category,
      title: item.title,
      brief: item.notes ?? undefined,
    });
  }

  logger.info({ teamId: job.data.teamId, count: createdItems.length }, "queued script-writer jobs for new content plan items");
  return output;
}
