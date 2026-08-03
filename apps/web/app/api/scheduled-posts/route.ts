import { NextResponse } from "next/server";
import { prisma } from "@muma/database";
import { requireCurrentTeam } from "@/lib/current-team";

export async function GET(request: Request) {
  const { team } = await requireCurrentTeam();
  const limit = Number(new URL(request.url).searchParams.get("limit") ?? 50);

  const posts = await prisma.scheduledPost.findMany({
    where: { teamId: team.id },
    orderBy: { scheduledFor: "asc" },
    take: Math.min(Math.max(limit, 1), 200),
    include: { socialAccount: true },
  });

  return NextResponse.json({ posts });
}
