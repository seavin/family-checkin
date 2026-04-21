import { NextRequest, NextResponse } from "next/server";

import { requireSessionUser } from "@/lib/auth";
import { reviewCheckin } from "@/lib/tasks";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ checkinId: string }> },
) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { checkinId } = await context.params;
    const body = await request.json();
    const payload = await reviewCheckin(user, checkinId, body);
    return NextResponse.json(payload);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to review check-in.";
    const status = /permission/i.test(message) ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
