"use client";

import { signIn } from "next-auth/react";
import { useState, useTransition } from "react";

export function GoogleSignInButton({
  disabled = false,
}: {
  disabled?: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={disabled || isPending}
        onClick={() => {
          startTransition(async () => {
            setError(null);
            const result = await signIn("google", { callbackUrl: "/" });
            if (result?.error) {
              setError(result.error);
            }
          });
        }}
        className="inline-flex w-full items-center justify-center rounded-xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Connecting..." : "Continue with Google"}
      </button>
      {error ? <p className="text-sm text-rose-700">{error}</p> : null}
    </div>
  );
}
