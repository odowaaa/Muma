import { prisma } from "@muma/database";
import { requireCurrentTeam } from "@/lib/current-team";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function ProjectsPage() {
  const { team } = await requireCurrentTeam();

  const assets = await prisma.contentAsset.findMany({
    where: { teamId: team.id },
    orderBy: { updatedAt: "desc" },
    take: 50,
    include: { contentPlanItem: true, mediaAssets: true },
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Projects</h2>
        <p className="text-muted-foreground">Every script, caption, and article the Script Writer Agent has produced.</p>
      </div>

      {assets.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-sm text-muted-foreground">
            No content assets yet. Ask the AI Chat Assistant to write a script for a planned content idea.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {assets.map((asset) => (
            <Card key={asset.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{asset.title ?? asset.contentPlanItem.title}</CardTitle>
                  <Badge variant="secondary">{asset.platform}</Badge>
                </div>
                <CardDescription>{asset.type.replaceAll("_", " ")} · v{asset.version} · {asset.mediaAssets.length} media file(s)</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="line-clamp-4 text-sm text-muted-foreground">{asset.body}</p>
                {asset.hashtags.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1">
                    {asset.hashtags.map((tag) => (
                      <Badge key={tag} variant="outline">#{tag}</Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
