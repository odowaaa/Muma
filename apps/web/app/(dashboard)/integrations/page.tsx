import { prisma } from "@muma/database";
import { requireCurrentTeam } from "@/lib/current-team";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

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
  const { team } = await requireCurrentTeam();

  const integrations = await prisma.integration.findMany({ where: { teamId: team.id } });
  const connected = new Set(integrations.filter((i) => i.isActive).map((i) => i.provider));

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
          <CardTitle>Providers</CardTitle>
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
