import { Queue } from "bullmq";
import { getRedisConnectionOptions } from "./redis";

export const QUEUE_NAMES = {
  research: "research",
  contentPlanning: "content-planning",
  scriptWriter: "script-writer",
  image: "image",
  voice: "voice",
  scheduling: "scheduling",
  publishing: "publishing",
  analytics: "analytics",
  learning: "learning",
  notification: "notification",
  orchestrator: "orchestrator",
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

const defaultJobOptions = {
  attempts: 3,
  backoff: { type: "exponential" as const, delay: 5_000 },
  removeOnComplete: { count: 500 },
  removeOnFail: { count: 1000 },
};

const queues = new Map<QueueName, Queue>();

export function getQueue(name: QueueName): Queue {
  let queue = queues.get(name);
  if (!queue) {
    queue = new Queue(name, { connection: getRedisConnectionOptions(), defaultJobOptions });
    queues.set(name, queue);
  }
  return queue;
}

export async function closeAllQueues(): Promise<void> {
  await Promise.all([...queues.values()].map((q) => q.close()));
}
