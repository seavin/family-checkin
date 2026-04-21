import { NextRequest, NextResponse } from "next/server";

import { requireSessionUser } from "@/lib/auth";
import { submitCheckin } from "@/lib/tasks";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const payload = await submitCheckin(user, body);
    return NextResponse.json(payload);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to submit check-in.";
    const status = /permission/i.test(message) ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
