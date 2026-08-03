import { parseTeamAutomationSettings } from "@muma/types";
import { prisma } from "@muma/database";
import { requireCurrentTeam } from "@/lib/current-team";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { TeamNameForm } from "./team-name-form";
import { AutomationSettingsForm } from "./automation-settings-form";

export default async function SettingsPage() {
  const { team, user, role } = await requireCurrentTeam();
  const canEdit = role === "OWNER" || role === "ADMIN";
  const auditLogs = canEdit
    ? await prisma.auditLog.findMany({ where: { teamId: team.id }, orderBy: { createdAt: "desc" }, take: 10 })
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Settings</h2>
        <p className="text-muted-foreground">Workspace and account preferences.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Workspace</CardTitle>
          <CardDescription>Slug: {team.slug}</CardDescription>
        </CardHeader>
        <CardContent>
          <TeamNameForm initialName={team.name} canEdit={canEdit} />
        </CardContent>
      </Card>

      <AutomationSettingsForm initialSettings={parseTeamAutomationSettings(team.settings)} canEdit={canEdit} />

      <Card>
        <CardHeader>
          <CardTitle>Your account</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p><span className="text-muted-foreground">Email:</span> {user.email}</p>
          <p><span className="text-muted-foreground">Role:</span> {role}</p>
        </CardContent>
      </Card>

      {canEdit && (
        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>Audit log of sensitive changes to this workspace.</CardDescription>
          </CardHeader>
          <CardContent>
            {auditLogs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No activity recorded yet.</p>
            ) : (
              <ul className="divide-y text-sm">
                {auditLogs.map((log) => (
                  <li key={log.id} className="flex items-center justify-between py-2">
                    <span>{log.action}</span>
                    <span className="text-xs text-muted-foreground">{log.createdAt.toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
