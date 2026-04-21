"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type TaskItem = {
  id: string;
  title: string;
  categoryKey: string;
  expectedMinutes: number;
  status: string;
  checkin: {
    id: string;
    minutes: number;
    reflection: string;
    status: string;
    reviewNote: string | null;
  } | null;
};

function statusClasses(status: string) {
  if (status === "APPROVED") {
    return "bg-emerald-100 text-emerald-800";
  }

  if (status === "REJECTED") {
    return "bg-rose-100 text-rose-800";
  }

  if (status === "SUBMITTED") {
    return "bg-amber-100 text-amber-800";
  }

  return "bg-slate-100 text-slate-700";
}

export function TodayClient({ tasks }: { tasks: TaskItem[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});

  return (
    <div className="space-y-4">
      {tasks.map((task) => (
        <form
          key={task.id}
          className="rounded-[1.5rem] border border-slate-200 bg-white p-5 shadow-sm"
          onSubmit={(event) => {
            event.preventDefault();
            const formData = new FormData(event.currentTarget);
            const minutes = Number(formData.get("minutes"));
            const reflection = String(formData.get("reflection") ?? "");

            startTransition(async () => {
              setErrors((current) => ({ ...current, [task.id]: "" }));
              const response = await fetch("/api/checkins", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  taskInstanceId: task.id,
                  minutes,
                  reflection,
                }),
              });

              if (!response.ok) {
                const body = (await response.json().catch(() => null)) as {
                  error?: string;
                } | null;
                setErrors((current) => ({
                  ...current,
                  [task.id]: body?.error ?? "Unable to submit check-in.",
                }));
                return;
              }

              router.refresh();
            });
          }}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-xl font-semibold text-slate-950">
                  {task.title}
                </h3>
                <span className="rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-700 ring-1 ring-slate-200">
                  {task.categoryKey}
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${statusClasses(task.status)}`}
                >
                  {task.status}
                </span>
              </div>
              <p className="text-sm text-slate-600">
                Expected time: {task.expectedMinutes} minutes
              </p>
              {task.checkin?.reviewNote ? (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  Review note: {task.checkin.reviewNote}
                </p>
              ) : null}
            </div>

            <div className="text-sm text-slate-500">
              {task.checkin
                ? `Latest submission: ${task.checkin.minutes} min`
                : "Not submitted yet"}
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-[160px_1fr]">
            <label className="space-y-2 text-sm font-medium text-slate-700">
              Minutes
              <input
                name="minutes"
                type="number"
                min={0}
                max={600}
                defaultValue={task.checkin?.minutes ?? task.expectedMinutes}
                disabled={task.status === "APPROVED" || isPending}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none transition focus:border-cyan-500"
              />
            </label>
            <label className="space-y-2 text-sm font-medium text-slate-700">
              Reflection
              <textarea
                name="reflection"
                rows={3}
                defaultValue={task.checkin?.reflection ?? ""}
                disabled={task.status === "APPROVED" || isPending}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none transition focus:border-cyan-500"
                placeholder="What went well today?"
              />
            </label>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="min-h-5 text-sm text-rose-700">
              {errors[task.id] ?? ""}
            </p>
            <button
              type="submit"
              disabled={task.status === "APPROVED" || isPending}
              className="rounded-full bg-cyan-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {task.status === "APPROVED"
                ? "Approved"
                : isPending
                  ? "Saving..."
                  : "Submit check-in"}
            </button>
          </div>
        </form>
      ))}
    </div>
  );
}
