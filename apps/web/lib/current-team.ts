import "server-only";
import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { prisma } from "@muma/database";

/**
 * Resolves the signed-in Clerk user to a Muma User + their default Team,
 * creating both on first sign-in. Muma supports multi-user teams (see the
 * TeamMember/TeamRole model), but every user gets a personal team
 * automatically so the product is usable without an explicit "create team"
 * onboarding step.
 *
 * Wrapped in React's cache() for request-level memoization: the dashboard
 * layout and every page under it each call requireCurrentTeam()
 * independently, and without this they'd race to upsert the same user row
 * concurrently on a brand-new sign-in (verified directly: two concurrent
 * `prisma.user.upsert()` calls for the same clerkId, one failing with
 * "Unique constraint failed on the fields: (clerkId)"). cache() ensures
 * they all share a single in-flight call per request.
 */
export const requireCurrentTeam = cache(async () => {
  const { userId: clerkId } = auth();
  if (!clerkId) {
    throw new Error("Not authenticated");
  }

  const clerkUser = await currentUser();
  const email = clerkUser?.emailAddresses[0]?.emailAddress ?? `${clerkId}@unknown.local`;

  const user = await prisma.user.upsert({
    where: { clerkId },
    update: { email },
    create: {
      clerkId,
      email,
      name: clerkUser ? `${clerkUser.firstName ?? ""} ${clerkUser.lastName ?? ""}`.trim() || null : null,
      avatarUrl: clerkUser?.imageUrl,
    },
    include: { memberships: { include: { team: true } } },
  });

  const existingMembership = user.memberships[0];
  if (existingMembership) {
    return { user, team: existingMembership.team, role: existingMembership.role };
  }

  const slug = `${email.split("@")[0]}-${user.id.slice(-6)}`.toLowerCase().replace(/[^a-z0-9-]/g, "-");
  const team = await prisma.team.create({
    data: {
      name: clerkUser?.firstName ? `${clerkUser.firstName}'s Workspace` : "My Workspace",
      slug,
      members: { create: { userId: user.id, role: "OWNER" } },
    },
  });

  return { user, team, role: "OWNER" as const };
});
