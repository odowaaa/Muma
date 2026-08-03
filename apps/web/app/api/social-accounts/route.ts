import { NextResponse } from "next/server";
import { z } from "zod";
import { encryptSecret } from "@muma/config";
import { prisma } from "@muma/database";
import { PLATFORM_VALUES } from "@muma/types";
import { requireCurrentTeam } from "@/lib/current-team";
import { recordAuditLog } from "@/lib/audit-log";

const bodySchema = z.object({
  platform: z.enum(PLATFORM_VALUES),
  handle: z.string().min(1),
  externalAccountId: z.string().min(1),
  accessToken: z.string().min(1),
});

export async function GET() {
  const { team } = await requireCurrentTeam();
  const accounts = await prisma.socialAccount.findMany({
    where: { teamId: team.id },
    orderBy: { connectedAt: "desc" },
    select: {
      id: true,
      platform: true,
      handle: true,
      displayName: true,
      isActive: true,
      connectedAt: true,
    },
  });
  return NextResponse.json({ accounts });
}

/**
 * Connects a social account by pasting an already-obtained OAuth access
 * token, rather than running a full OAuth redirect flow — this dev
 * environment has no public callback URL for platforms to redirect back
 * to. The token is encrypted at rest (packages/config's AES-256-GCM
 * helpers) and only ever decrypted server-side at publish/analytics time.
 */
export async function POST(request: Request) {
  const { team, user, role } = await requireCurrentTeam();

  if (role !== "OWNER" && role !== "ADMIN") {
    return NextResponse.json({ error: "Only owners and admins can connect accounts" }, { status: 403 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { platform, handle, externalAccountId, accessToken } = parsed.data;

  const account = await prisma.socialAccount.upsert({
    where: { teamId_platform_externalAccountId: { teamId: team.id, platform, externalAccountId } },
    update: { handle, accessTokenEncrypted: encryptSecret(accessToken), isActive: true },
    create: {
      teamId: team.id,
      platform,
      handle,
      externalAccountId,
      accessTokenEncrypted: encryptSecret(accessToken),
    },
    select: { id: true, platform: true, handle: true, isActive: true, connectedAt: true },
  });

  // Never log the access token itself — only which account was connected.
  await recordAuditLog({
    teamId: team.id,
    userId: user.id,
    action: "social_account.connect",
    entity: "SocialAccount",
    entityId: account.id,
    metadata: { platform, handle },
  });

  return NextResponse.json({ account });
}
