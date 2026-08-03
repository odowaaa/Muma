import { prisma } from "@muma/database";
import { requireCurrentTeam } from "@/lib/current-team";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EngagementChart } from "./engagement-chart";

export default async function AnalyticsPage() {
  const { team } = await requireCurrentTeam();

  const snapshots = await prisma.analyticsSnapshot.findMany({
    where: { teamId: team.id },
    orderBy: { capturedAt: "asc" },
    take: 200,
  });

  const byDay = new Map<string, { views: number; engagementSum: number; count: number }>();
  for (const s of snapshots) {
    const key = s.capturedAt.toISOString().slice(0, 10);
    const existing = byDay.get(key) ?? { views: 0, engagementSum: 0, count: 0 };
    existing.views += s.views;
    existing.engagementSum += s.engagementRate;
    existing.count += 1;
    byDay.set(key, existing);
  }

  const chartData = [...byDay.entries()].map(([date, v]) => ({
    date,
    views: v.views,
    engagementRate: v.count ? v.engagementSum / v.count : 0,
  }));

  const totals = snapshots.reduce(
    (acc, s) => {
      acc.views += s.views;
      acc.likes += s.likes;
      acc.comments += s.comments;
      acc.shares += s.shares;
      return acc;
    },
    { views: 0, likes: 0, comments: 0, shares: 0 },
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Analytics</h2>
        <p className="text-muted-foreground">Views, engagement, and growth across every connected platform.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        {[
          { label: "Views", value: totals.views },
          { label: "Likes", value: totals.likes },
          { label: "Comments", value: totals.comments },
          { label: "Shares", value: totals.shares },
        ].map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{stat.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value.toLocaleString()}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Views &amp; engagement rate over time</CardTitle>
        </CardHeader>
        <CardContent>
          {chartData.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No analytics data yet. It will populate once the Analytics Agent starts polling connected accounts.
            </p>
          ) : (
            <EngagementChart data={chartData} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
