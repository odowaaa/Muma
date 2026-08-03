import { NextResponse } from "next/server";
import { prisma } from "@muma/database";
import { requireCurrentTeam } from "@/lib/current-team";
import { recordAuditLog } from "@/lib/audit-log";

export async function GET() {
  const { team, role } = await requireCurrentTeam();
  return NextResponse.json({ team, role });
}

export async function PATCH(request: Request) {
  const { team, user, role } = await requireCurrentTeam();

  if (role !== "OWNER" && role !== "ADMIN") {
    return NextResponse.json({ error: "Only owners and admins can update workspace settings" }, { status: 403 });
  }

  const { name } = (await request.json()) as { name?: string };
  if (!name || typeof name !== "string" || name.trim().length === 0) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  const updated = await prisma.team.update({
    where: { id: team.id },
    data: { name: name.trim().slice(0, 200) },
  });

  await recordAuditLog({
    teamId: team.id,
    userId: user.id,
    action: "team.name.update",
    entity: "Team",
    entityId: team.id,
    metadata: { previousName: team.name, newName: updated.name },
  });

  return NextResponse.json({ team: updated });
}
