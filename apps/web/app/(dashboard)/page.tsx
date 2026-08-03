import { prisma } from "@muma/database";
import { requireCurrentTeam } from "@/lib/current-team";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function HomePage() {
  const { team } = await requireCurrentTeam();

  const [findingsCount, planItemsCount, scheduledCount, recentRuns] = await Promise.all([
    prisma.researchFinding.count({ where: { teamId: team.id } }),
    prisma.contentPlanItem.count({ where: { teamId: team.id } }),
    prisma.scheduledPost.count({ where: { teamId: team.id, status: "SCHEDULED" } }),
    prisma.agentRun.findMany({
      where: { teamId: team.id },
      orderBy: { startedAt: "desc" },
      take: 8,
    }),
  ]);

  const stats = [
    { label: "Research findings", value: findingsCount },
    { label: "Content plan items", value: planItemsCount },
    { label: "Scheduled posts", value: scheduledCount },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Welcome back</h2>
        <p className="text-muted-foreground">Here&apos;s what {team.name} has been up to.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{stat.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent agent runs</CardTitle>
        </CardHeader>
        <CardContent>
          {recentRuns.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No agent runs yet. Trigger the Research Agent from the AI Chat tab to get started.
            </p>
          ) : (
            <ul className="divide-y">
              {recentRuns.map((run) => (
                <li key={run.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-medium">{run.agentType.replaceAll("_", " ")}</p>
                    <p className="text-xs text-muted-foreground">{run.startedAt.toLocaleString()}</p>
                  </div>
                  <Badge variant={run.status === "SUCCEEDED" ? "default" : run.status === "FAILED" ? "destructive" : "secondary"}>
                    {run.status}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
