import { NextResponse } from "next/server";
import { z } from "zod";
import { ScriptWriterAgent } from "@muma/agents";
import { CONTENT_CATEGORY_VALUES, PLATFORM_VALUES } from "@muma/types";
import { requireCurrentTeam } from "@/lib/current-team";
import { enforceRateLimit } from "@/lib/rate-limit";

const bodySchema = z.object({
  contentPlanItemId: z.string(),
  platform: z.enum(PLATFORM_VALUES),
  category: z.enum(CONTENT_CATEGORY_VALUES),
  title: z.string(),
  brief: z.string().optional(),
});

export async function POST(request: Request) {
  const { team, user } = await requireCurrentTeam();

  const limited = await enforceRateLimit(`${team.id}:agents:script`);
  if (limited) return limited;

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const output = await new ScriptWriterAgent().run(
      { teamId: team.id, ...parsed.data },
      { teamId: team.id, userId: user.id },
    );
    return NextResponse.json(output);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Script writer agent failed" }, { status: 500 });
  }
}
