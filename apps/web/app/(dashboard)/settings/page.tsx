import { parseTeamAutomationSettings } from "@muma/types";
import { requireCurrentTeam } from "@/lib/current-team";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { TeamNameForm } from "./team-name-form";
import { AutomationSettingsForm } from "./automation-settings-form";

export default async function SettingsPage() {
  const { team, user, role } = await requireCurrentTeam();
  const canEdit = role === "OWNER" || role === "ADMIN";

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
    </div>
  );
}
