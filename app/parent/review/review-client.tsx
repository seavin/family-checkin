"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type QueueItem = {
  id: string;
  profileName: string;
  taskTitle: string;
  categoryKey: string;
  dueDateLabel: string;
  minutes: number;
  reflection: string;
  basePoints: number;
};

export function ReviewClient({ queue }: { queue: QueueItem[] }) {
  const router = useRouter();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  const submitReview = (checkinId: string, action: "APPROVE" | "REJECT") => {
    startTransition(async () => {
      setErrors((current) => ({ ...current, [checkinId]: "" }));
      const response = await fetch(`/api/review/${checkinId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action,
          reviewNote: notes[checkinId] ?? "",
        }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setErrors((current) => ({
          ...current,
          [checkinId]: body?.error ?? "Unable to review check-in.",
        }));
        return;
      }

      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      {queue.map((item) => (
        <article
          key={item.id}
          className="rounded-[1.5rem] border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-xl font-semibold text-slate-950">
                  {item.taskTitle}
                </h3>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-700">
                  {item.categoryKey}
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                {item.profileName} · {item.dueDateLabel} · {item.minutes} min ·{" "}
                {item.basePoints} pts
              </p>
            </div>
          </div>

          <p className="mt-4 rounded-2xl bg-slate-50 px-4 py-3 text-sm leading-7 text-slate-700">
            {item.reflection}
          </p>

          <label className="mt-4 block space-y-2 text-sm font-medium text-slate-700">
            Review note
            <textarea
              rows={3}
              value={notes[item.id] ?? ""}
              onChange={(event) => {
                const value = event.target.value;
                setNotes((current) => ({ ...current, [item.id]: value }));
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none transition focus:border-cyan-500"
              placeholder="Optional feedback"
            />
          </label>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="min-h-5 text-sm text-rose-700">
              {errors[item.id] ?? ""}
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => submitReview(item.id, "REJECT")}
                disabled={isPending}
                className="rounded-full border border-rose-300 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={() => submitReview(item.id, "APPROVE")}
                disabled={isPending}
                className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Approve
              </button>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
