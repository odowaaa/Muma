import { prisma } from "@muma/database";
import { requireCurrentTeam } from "@/lib/current-team";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConnectAccountForm } from "./connect-account-form";

const ALL_PROVIDERS = [
  "OPENAI",
  "ANTHROPIC",
  "GEMINI",
  "ELEVENLABS",
  "CARTESIA",
  "HIGGSFIELD",
  "RUNWAY",
  "KLING",
  "PIKA",
  "VEO",
  "STABILITY",
  "FLUX",
  "YOUTUBE",
  "META",
  "TIKTOK",
  "X",
  "LINKEDIN",
  "PINTEREST",
  "TELEGRAM",
  "DISCORD",
  "WHATSAPP",
  "GOOGLE_DRIVE",
  "DROPBOX",
] as const;

export default async function IntegrationsPage() {
  const { team, role } = await requireCurrentTeam();

  const [integrations, socialAccounts] = await Promise.all([
    prisma.integration.findMany({ where: { teamId: team.id } }),
    prisma.socialAccount.findMany({ where: { teamId: team.id }, orderBy: { connectedAt: "desc" } }),
  ]);
  const connected = new Set(integrations.filter((i) => i.isActive).map((i) => i.provider));
  const canEdit = role === "OWNER" || role === "ADMIN";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Integrations</h2>
        <p className="text-muted-foreground">
          Connect AI providers, media generation services, and social platforms. Keys are encrypted at rest.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Connected social accounts</CardTitle>
          <CardDescription>{socialAccounts.length} account(s) connected</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {socialAccounts.length === 0 ? (
            <p className="text-sm text-muted-foreground">No social accounts connected yet.</p>
          ) : (
            socialAccounts.map((account) => (
              <div key={account.id} className="flex items-center justify-between rounded-md border p-3 text-sm">
                <div>
                  <p className="font-medium">{account.handle}</p>
                  <p className="text-xs text-muted-foreground">{account.platform}</p>
                </div>
                <Badge variant={account.isActive ? "default" : "outline"}>{account.isActive ? "Active" : "Inactive"}</Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <ConnectAccountForm canEdit={canEdit} />

      <Card>
        <CardHeader>
          <CardTitle>AI &amp; media providers</CardTitle>
          <CardDescription>{connected.size} of {ALL_PROVIDERS.length} connected</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {ALL_PROVIDERS.map((provider) => (
              <div key={provider} className="flex items-center justify-between rounded-md border p-3 text-sm">
                <span>{provider.replaceAll("_", " ")}</span>
                <Badge variant={connected.has(provider) ? "default" : "outline"}>
                  {connected.has(provider) ? "Connected" : "Not connected"}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
