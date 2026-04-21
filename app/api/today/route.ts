import { NextRequest, NextResponse } from "next/server";

import { requireSessionUser } from "@/lib/auth";
import { getTodayPayload } from "@/lib/tasks";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const date = request.nextUrl.searchParams.get("date");
    const profileId = request.nextUrl.searchParams.get("profileId");
    const payload = await getTodayPayload(user, { date, profileId });
    return NextResponse.json(payload);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to load tasks.";
    const status = /permission|access/i.test(message) ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
