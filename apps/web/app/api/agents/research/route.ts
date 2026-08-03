import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@muma/database";
import { ResearchAgent } from "@muma/agents";
import { RESEARCH_TYPE_VALUES } from "@muma/types";
import { requireCurrentTeam } from "@/lib/current-team";
import { enforceRateLimit } from "@/lib/rate-limit";

const bodySchema = z.object({
  focusTopics: z.array(z.string()).default([]),
  types: z.array(z.enum(RESEARCH_TYPE_VALUES)).optional(),
  limitPerType: z.number().int().min(1).max(20).optional(),
});

export async function POST(request: Request) {
  const { team, user } = await requireCurrentTeam();

  const limited = await enforceRateLimit(`${team.id}:agents:research`);
  if (limited) return limited;

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const output = await new ResearchAgent().run(
      { teamId: team.id, ...parsed.data },
      { teamId: team.id, userId: user.id },
    );
    return NextResponse.json(output);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Research agent failed" }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const { team } = await requireCurrentTeam();
  const limit = Number(new URL(request.url).searchParams.get("limit") ?? 50);

  const findings = await prisma.researchFinding.findMany({
    where: { teamId: team.id },
    orderBy: { discoveredAt: "desc" },
    take: Math.min(Math.max(limit, 1), 200),
  });

  return NextResponse.json({ findings });
}
