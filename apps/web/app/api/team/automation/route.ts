import { NextResponse } from "next/server";
import { prisma } from "@muma/database";
import { parseTeamAutomationSettings, teamAutomationSettingsSchema } from "@muma/types";
import { requireCurrentTeam } from "@/lib/current-team";
import { recordAuditLog } from "@/lib/audit-log";

export async function GET() {
  const { team } = await requireCurrentTeam();
  return NextResponse.json({ settings: parseTeamAutomationSettings(team.settings) });
}

export async function PATCH(request: Request) {
  const { team, user, role } = await requireCurrentTeam();

  if (role !== "OWNER" && role !== "ADMIN") {
    return NextResponse.json({ error: "Only owners and admins can update automation settings" }, { status: 403 });
  }

  const parsed = teamAutomationSettingsSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const updated = await prisma.team.update({
    where: { id: team.id },
    data: { settings: parsed.data },
  });

  await recordAuditLog({
    teamId: team.id,
    userId: user.id,
    action: "team.automation_settings.update",
    entity: "Team",
    entityId: team.id,
    metadata: { settings: parsed.data },
  });

  return NextResponse.json({ settings: parseTeamAutomationSettings(updated.settings) });
}
