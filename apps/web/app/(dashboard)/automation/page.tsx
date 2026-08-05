import { prisma } from "@muma/database";
import { requireCurrentTeam } from "@/lib/current-team";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const SCHEDULED_JOBS = [
  {
    cadence: "Daily",
    jobs: [
      "Research trends — 06:00 UTC",
      "Plan content + draft scripts — 06:30 UTC",
      "Poll analytics — every 6h",
      "Learn from performance — 07:00 UTC",
      "Send daily report — 08:00 UTC",
    ],
  },
  { cadence: "Weekly", jobs: ["Send weekly performance report — Mondays 09:00 UTC"] },
  { cadence: "Monthly", jobs: ["Send monthly performance + growth report — 1st of month, 09:00 UTC"] },
];

export default async function AutomationPage() {
  const { team } = await requireCurrentTeam();

  const runs = await prisma.agentRun.findMany({
    where: { teamId: team.id },
    orderBy: { startedAt: "desc" },
    take: 30,
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Automation</h2>
        <p className="text-muted-foreground">Recurring jobs run by the worker, and a log of every agent invocation.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {SCHEDULED_JOBS.map(({ cadence, jobs }) => (
          <Card key={cadence}>
            <CardHeader>
              <CardTitle className="text-base">{cadence}</CardTitle>
              <CardDescription>{jobs.length} recurring job(s)</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
                {jobs.map((job) => (
                  <li key={job}>{job}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        Publishing isn&apos;t a fixed cron — each scheduled post is published automatically at its own chosen
        time. Automated comment replies and database backups aren&apos;t built yet.
      </p>

      <Card>
        <CardHeader>
          <CardTitle>Agent run log</CardTitle>
        </CardHeader>
        <CardContent>
          {runs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No agent runs recorded yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2 font-medium">Agent</th>
                  <th className="py-2 font-medium">Status</th>
                  <th className="py-2 font-medium">Started</th>
                  <th className="py-2 font-medium">Duration</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id} className="border-b last:border-0">
                    <td className="py-2">{run.agentType.replaceAll("_", " ")}</td>
                    <td className="py-2">
                      <Badge variant={run.status === "SUCCEEDED" ? "default" : run.status === "FAILED" ? "destructive" : "secondary"}>
                        {run.status}
                      </Badge>
                    </td>
                    <td className="py-2 text-muted-foreground">{run.startedAt.toLocaleString()}</td>
                    <td className="py-2 text-muted-foreground">{run.durationMs ? `${run.durationMs}ms` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
