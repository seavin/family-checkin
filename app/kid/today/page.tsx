import Link from "next/link";
import { redirect } from "next/navigation";

import { SignOutButton } from "@/components/sign-out-button";
import { requireSessionUser } from "@/lib/auth";
import {
  getLastSevenDaysSummary,
  getTodayPayload,
  listSelectableProfiles,
} from "@/lib/tasks";

import { TodayClient } from "./today-client";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{
    date?: string;
    profileId?: string;
  }>;
};

export default async function KidTodayPage({ searchParams }: PageProps) {
  const user = await requireSessionUser();
  if (!user) {
    redirect("/sign-in");
  }

  const params = await searchParams;
  const [payload, profiles, history] = await Promise.all([
    getTodayPayload(user, {
      date: params.date,
      profileId: params.profileId,
    }),
    listSelectableProfiles(user),
    getTodayPayload(user, {
      date: params.date,
      profileId: params.profileId,
    }).then((today) => getLastSevenDaysSummary(today.profile.id, today.date)),
  ]);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-8 px-6 py-8 sm:px-10">
      <header className="flex flex-col gap-5 rounded-[2rem] bg-white p-6 shadow-[0_20px_70px_rgba(15,23,42,0.08)] sm:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-3">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-cyan-700">
              Today
            </p>
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                {payload.profile.displayName}&apos;s checklist
              </h1>
              <p className="mt-2 text-slate-600">{payload.dateLabel}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {user.role !== "CHILD" ? (
              <Link
                href="/parent/review"
                className="rounded-full border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-900 hover:text-slate-950"
              >
                Review queue
              </Link>
            ) : null}
            <SignOutButton />
          </div>
        </div>

        <form className="grid gap-4 rounded-[1.5rem] bg-slate-50 p-4 lg:grid-cols-[1fr_200px_auto] lg:items-end">
          <label className="space-y-2 text-sm font-medium text-slate-700">
            Profile
            <select
              name="profileId"
              defaultValue={payload.profile.id}
              disabled={profiles.length <= 1}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 outline-none transition focus:border-cyan-500 disabled:bg-slate-100"
            >
              {profiles.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.displayName}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-2 text-sm font-medium text-slate-700">
            Date
            <input
              type="date"
              name="date"
              defaultValue={payload.date}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 outline-none transition focus:border-cyan-500"
            />
          </label>
          <button
            type="submit"
            className="rounded-full bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Load day
          </button>
        </form>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-[1.5rem] border border-slate-200 p-5">
            <p className="text-sm uppercase tracking-wide text-slate-500">
              Total points
            </p>
            <p className="mt-3 text-3xl font-semibold text-slate-950">
              {payload.summary.totalPoints}
            </p>
          </div>
          <div className="rounded-[1.5rem] border border-slate-200 p-5">
            <p className="text-sm uppercase tracking-wide text-slate-500">
              Perfect-day streak
            </p>
            <p className="mt-3 text-3xl font-semibold text-slate-950">
              {payload.summary.perfectDayStreak}
            </p>
          </div>
          <div className="rounded-[1.5rem] border border-slate-200 p-5">
            <p className="text-sm uppercase tracking-wide text-slate-500">
              Badges earned
            </p>
            <p className="mt-3 text-3xl font-semibold text-slate-950">
              {payload.summary.badges.length}
            </p>
          </div>
        </div>
      </header>

      <section className="grid gap-8 lg:grid-cols-[1.4fr_0.6fr]">
        <div>
          {payload.instances.length === 0 ? (
            <div className="rounded-[1.5rem] border border-dashed border-slate-300 bg-white p-8 text-slate-600">
              No scheduled tasks for this date.
            </div>
          ) : (
            <TodayClient tasks={payload.instances} />
          )}
        </div>

        <aside className="space-y-4">
          <section className="rounded-[1.5rem] bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-950">
              Recent badges
            </h2>
            <div className="mt-4 space-y-3">
              {payload.summary.badges.length === 0 ? (
                <p className="text-sm text-slate-500">No badges yet.</p>
              ) : (
                payload.summary.badges.map((badge) => (
                  <div
                    key={`${badge.code}-${badge.awardedAt}`}
                    className="rounded-2xl bg-slate-50 px-4 py-3"
                  >
                    <p className="font-semibold text-slate-900">{badge.name}</p>
                    <p className="mt-1 text-sm text-slate-600">
                      {badge.description}
                    </p>
                    <p className="mt-2 text-xs uppercase tracking-wide text-slate-500">
                      {badge.awardedForDate ?? badge.awardedAt.slice(0, 10)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-[1.5rem] bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-950">
              Last 7 days
            </h2>
            <div className="mt-4 space-y-3">
              {history.map((day) => (
                <div
                  key={day.date}
                  className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3"
                >
                  <div>
                    <p className="font-medium text-slate-900">{day.label}</p>
                    <p className="text-sm text-slate-500">
                      {day.approved}/{day.total} approved
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      day.perfect
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {day.perfect ? "Perfect" : "Open"}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </section>
    </main>
  );
}
