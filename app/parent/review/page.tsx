import Link from "next/link";
import { redirect } from "next/navigation";

import { SignOutButton } from "@/components/sign-out-button";
import { requireSessionUser } from "@/lib/auth";
import { getReviewQueue } from "@/lib/tasks";

import { ReviewClient } from "./review-client";

export const dynamic = "force-dynamic";

export default async function ParentReviewPage() {
  const user = await requireSessionUser();
  if (!user) {
    redirect("/sign-in");
  }

  if (user.role === "CHILD") {
    redirect("/kid/today");
  }

  const queue = await getReviewQueue(user);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-6 py-8 sm:px-10">
      <header className="rounded-[2rem] bg-white p-6 shadow-[0_20px_70px_rgba(15,23,42,0.08)] sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-emerald-700">
              Review
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
              Submitted check-ins
            </h1>
            <p className="mt-2 max-w-2xl text-slate-600">
              Approving a check-in updates task status, adds points, and
              triggers badge evaluation.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/kid/today"
              className="rounded-full border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-900 hover:text-slate-950"
            >
              Today view
            </Link>
            <SignOutButton />
          </div>
        </div>
      </header>

      {queue.length === 0 ? (
        <section className="rounded-[1.5rem] border border-dashed border-slate-300 bg-white p-8 text-slate-600">
          Nothing is waiting for review.
        </section>
      ) : (
        <ReviewClient queue={queue} />
      )}
    </main>
  );
}
