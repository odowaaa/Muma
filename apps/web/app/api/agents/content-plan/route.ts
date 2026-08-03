import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@muma/database";
import { ContentPlanningAgent } from "@muma/agents";
import { PLATFORM_VALUES } from "@muma/types";
import { requireCurrentTeam } from "@/lib/current-team";
import { enforceRateLimit } from "@/lib/rate-limit";

const bodySchema = z.object({
  startDate: z.string(),
  endDate: z.string(),
  platforms: z.array(z.enum(PLATFORM_VALUES)).min(1),
  postsPerPlatformPerDay: z.number().int().min(1).max(10).optional(),
  researchFindingIds: z.array(z.string()).optional(),
});

export async function POST(request: Request) {
  const { team, user } = await requireCurrentTeam();

  const limited = await enforceRateLimit(`${team.id}:agents:content-plan`);
  if (limited) return limited;

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const output = await new ContentPlanningAgent().run(
      { teamId: team.id, ...parsed.data },
      { teamId: team.id, userId: user.id },
    );
    return NextResponse.json(output);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Content planning agent failed" }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const { team } = await requireCurrentTeam();
  const limit = Number(new URL(request.url).searchParams.get("limit") ?? 50);

  const items = await prisma.contentPlanItem.findMany({
    where: { teamId: team.id },
    orderBy: { plannedDate: "asc" },
    take: Math.min(Math.max(limit, 1), 200),
  });

  return NextResponse.json({ items });
}
