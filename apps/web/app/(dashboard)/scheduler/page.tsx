import { prisma } from "@muma/database";
import { requireCurrentTeam } from "@/lib/current-team";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const COLUMNS = ["DRAFT", "QUEUED", "SCHEDULED", "PUBLISHED", "FAILED"] as const;

export default async function SchedulerPage() {
  const { team } = await requireCurrentTeam();

  const posts = await prisma.scheduledPost.findMany({
    where: { teamId: team.id },
    orderBy: { scheduledFor: "asc" },
    include: { socialAccount: true },
  });

  const byStatus = Object.fromEntries(COLUMNS.map((status) => [status, posts.filter((p) => p.status === status)]));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Scheduler</h2>
        <p className="text-muted-foreground">Draft, queued, scheduled, and published posts across every connected account.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        {COLUMNS.map((status) => (
          <Card key={status}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">{status} ({byStatus[status].length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {byStatus[status].length === 0 ? (
                <p className="text-xs text-muted-foreground">Nothing here yet.</p>
              ) : (
                byStatus[status].map((post) => (
                  <div key={post.id} className="rounded-md border p-2 text-xs">
                    <p className="font-medium">{post.platform}</p>
                    <p className="text-muted-foreground">{post.scheduledFor.toLocaleString()}</p>
                    {post.status === "FAILED" && post.failureReason && (
                      <Badge variant="destructive" className="mt-1">{post.failureReason.slice(0, 40)}</Badge>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
