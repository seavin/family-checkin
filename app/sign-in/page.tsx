import { redirect } from "next/navigation";

import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { getSession, isGoogleConfigured } from "@/lib/auth";

export default async function SignInPage() {
  const session = await getSession();
  if (session?.user?.id) {
    redirect("/");
  }

  const googleConfigured = isGoogleConfigured();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl items-center px-6 py-16 sm:px-10">
      <div className="grid w-full gap-8 rounded-[2rem] border border-slate-200 bg-white p-8 shadow-[0_24px_80px_rgba(15,23,42,0.08)] lg:grid-cols-[1.2fr_0.8fr] lg:p-12">
        <section className="space-y-6">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-cyan-700">
            Family Check-in
          </p>
          <h1 className="max-w-xl text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
            Daily family task check-ins with review, points, badges, and
            streaks.
          </h1>
          <p className="max-w-2xl text-lg leading-8 text-slate-600">
            Children submit today&apos;s task reflections, and parents or
            authorized editors review each check-in before it counts.
          </p>
          <div className="grid gap-4 text-sm text-slate-600 sm:grid-cols-3">
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="font-semibold text-slate-900">Review-first flow</p>
              <p className="mt-2">
                Only approved check-ins affect points, badges, and perfect-day
                streaks.
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="font-semibold text-slate-900">
                Profile-based tasks
              </p>
              <p className="mt-2">
                Adults and children share the same assignment and check-in
                model.
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="font-semibold text-slate-900">RRULE scheduling</p>
              <p className="mt-2">
                Recurring tasks are generated on demand for the requested local
                date.
              </p>
            </div>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-[1.5rem] bg-slate-950 p-6 text-white lg:p-8">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-slate-400">
              Access
            </p>
            <h2 className="mt-3 text-2xl font-semibold">
              Sign in with the Google account seeded for your profile.
            </h2>
            <p className="mt-4 text-sm leading-7 text-slate-300">
              Seeded users are matched by email. Unknown accounts are blocked
              from entering the app.
            </p>
          </div>

          <div className="space-y-4">
            <GoogleSignInButton disabled={!googleConfigured} />
            {!googleConfigured ? (
              <p className="text-sm text-amber-300">
                Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID and
                GOOGLE_CLIENT_SECRET first.
              </p>
            ) : null}
          </div>
        </section>
      </div>
    </main>
  );
}
