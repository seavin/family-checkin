import { redirect } from "next/navigation";

import { requireSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await requireSessionUser();

  if (!user) {
    redirect("/sign-in");
  }

  if (user.role === "CHILD") {
    redirect("/kid/today");
  }

  redirect("/parent/review");
}
