import { prisma, type Prisma } from "@muma/database";
import { createLogger } from "@muma/config";
import type { AgentType } from "@muma/types";

function toJsonValue(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

const logger = createLogger("agents");

export interface AgentRunContext {
  teamId: string;
  userId?: string;
}

/**
 * Base class for every AI agent. Wraps the concrete `execute` implementation
 * with an `AgentRun` audit trail (pending → running → succeeded/failed,
 * with input/output/duration recorded) so every agent invocation — whether
 * triggered by a cron job or from the dashboard — is observable the same
 * way.
 */
export abstract class BaseAgent<TInput, TOutput> {
  protected abstract readonly agentType: AgentType;
  protected abstract execute(input: TInput, context: AgentRunContext): Promise<TOutput>;

  async run(input: TInput, context: AgentRunContext): Promise<TOutput> {
    const agentRun = await prisma.agentRun.create({
      data: {
        teamId: context.teamId,
        userId: context.userId,
        agentType: this.agentType,
        status: "RUNNING",
        input: toJsonValue(input),
      },
    });

    const startedAt = Date.now();
    try {
      const output = await this.execute(input, context);
      await prisma.agentRun.update({
        where: { id: agentRun.id },
        data: {
          status: "SUCCEEDED",
          output: toJsonValue(output),
          finishedAt: new Date(),
          durationMs: Date.now() - startedAt,
        },
      });
      return output;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error({ agentType: this.agentType, teamId: context.teamId, error: errorMessage }, "agent run failed");
      await prisma.agentRun.update({
        where: { id: agentRun.id },
        data: {
          status: "FAILED",
          errorMessage,
          finishedAt: new Date(),
          durationMs: Date.now() - startedAt,
        },
      });
      throw error;
    }
  }
}
