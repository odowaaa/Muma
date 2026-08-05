"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PLATFORM_VALUES, type Platform, type TeamAutomationSettings } from "@muma/types";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface Props {
  initialSettings: TeamAutomationSettings | null;
  canEdit: boolean;
}

export function AutomationSettingsForm({ initialSettings, canEdit }: Props) {
  const router = useRouter();
  const [focusTopicsText, setFocusTopicsText] = useState(initialSettings?.focusTopics.join(", ") ?? "");
  const [platforms, setPlatforms] = useState<Set<Platform>>(new Set(initialSettings?.platforms ?? []));
  const [postsPerPlatformPerDay, setPostsPerPlatformPerDay] = useState(initialSettings?.postsPerPlatformPerDay ?? 1);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function togglePlatform(platform: Platform) {
    setPlatforms((prev) => {
      const next = new Set(prev);
      if (next.has(platform)) next.delete(platform);
      else next.add(platform);
      return next;
    });
    setSaved(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/team/automation", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          focusTopics: focusTopicsText
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          platforms: [...platforms],
          postsPerPlatformPerDay,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(JSON.stringify(data.error ?? "Failed to save"));
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Automation</CardTitle>
        <CardDescription>
          Drives the worker&apos;s automated runs: daily research and content planning, analytics polling,
          learning from performance, and daily/weekly/monthly reports (see the Automation page for the full
          schedule). Leave platforms empty to keep this workspace out of automated runs.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="focus-topics">Focus topics</label>
            <Input
              id="focus-topics"
              value={focusTopicsText}
              onChange={(e) => {
                setFocusTopicsText(e.target.value);
                setSaved(false);
              }}
              placeholder="AI tools, productivity, remote work"
              disabled={!canEdit || isSaving}
            />
            <p className="text-xs text-muted-foreground">Comma-separated niches the Research Agent should focus on.</p>
          </div>

          <div className="space-y-1.5">
            <span className="text-sm font-medium">Platforms</span>
            <div className="flex flex-wrap gap-2">
              {PLATFORM_VALUES.map((platform) => (
                <button
                  type="button"
                  key={platform}
                  disabled={!canEdit || isSaving}
                  onClick={() => togglePlatform(platform)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    platforms.has(platform)
                      ? "border-transparent bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent",
                  )}
                >
                  {platform.replaceAll("_", " ")}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="posts-per-day">Posts per platform per day</label>
            <Input
              id="posts-per-day"
              type="number"
              min={1}
              max={10}
              value={postsPerPlatformPerDay}
              onChange={(e) => {
                setPostsPerPlatformPerDay(Number(e.target.value) || 1);
                setSaved(false);
              }}
              disabled={!canEdit || isSaving}
              className="max-w-[8rem]"
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          {saved && <p className="text-sm text-muted-foreground">Saved.</p>}
          <Button type="submit" disabled={!canEdit || isSaving}>
            {isSaving ? "Saving…" : "Save automation settings"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
