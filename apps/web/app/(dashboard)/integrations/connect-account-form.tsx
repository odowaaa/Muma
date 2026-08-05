"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PLATFORM_VALUES, type Platform } from "@muma/types";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

/** Platforms with a working SocialPlatformClient today — see packages/integrations/src/platforms. */
const IMPLEMENTED_PLATFORMS: Platform[] = ["X", "DISCORD", "TELEGRAM", "LINKEDIN"];

export function ConnectAccountForm({ canEdit }: { canEdit: boolean }) {
  const router = useRouter();
  const [platform, setPlatform] = useState<Platform>("X");
  const [handle, setHandle] = useState("");
  const [externalAccountId, setExternalAccountId] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/social-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform, handle, externalAccountId, accessToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(JSON.stringify(data.error ?? "Failed to connect account"));
      setHandle("");
      setExternalAccountId("");
      setAccessToken("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect account");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Connect an account</CardTitle>
        <CardDescription>
          Paste an OAuth access token (or bot token, for Discord/Telegram) you&apos;ve already obtained for the
          account — there&apos;s no public OAuth callback URL in this environment to run a full connect flow yet.
          For Discord/Telegram, use the bot token as the access token and the channel/chat ID as the account ID.
          For LinkedIn, use the author URN (e.g. urn:li:organization:123) as the account ID. Only{" "}
          {new Intl.ListFormat("en", { type: "conjunction" }).format(IMPLEMENTED_PLATFORMS)} have a working
          publish/analytics client so far; other platforms will accept a connection but publishing will fail
          until their client is implemented.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium" htmlFor="platform">Platform</label>
              <select
                id="platform"
                value={platform}
                onChange={(e) => setPlatform(e.target.value as Platform)}
                disabled={!canEdit || isSaving}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {PLATFORM_VALUES.map((p) => (
                  <option key={p} value={p}>
                    {p.replaceAll("_", " ")}
                    {IMPLEMENTED_PLATFORMS.includes(p) ? "" : " (not yet implemented)"}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium" htmlFor="handle">Handle</label>
              <Input id="handle" value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@yourbrand" disabled={!canEdit || isSaving} required />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium" htmlFor="external-id">Account ID</label>
              <Input
                id="external-id"
                value={externalAccountId}
                onChange={(e) => setExternalAccountId(e.target.value)}
                placeholder="Platform's numeric/string user id"
                disabled={!canEdit || isSaving}
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium" htmlFor="access-token">Access token</label>
              <Input
                id="access-token"
                type="password"
                value={accessToken}
                onChange={(e) => setAccessToken(e.target.value)}
                placeholder="OAuth access token"
                disabled={!canEdit || isSaving}
                required
              />
            </div>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={!canEdit || isSaving}>
            {isSaving ? "Connecting…" : "Connect account"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
