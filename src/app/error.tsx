"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Icon, cardClass } from "./ui";

// Shown when a page fails to load, e.g. if the database is missing or unavailable.
// Technical details go to the console, not the screen.
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="grid min-h-screen place-items-center bg-[#f4f6fa] px-4">
      <div className={`${cardClass} w-full max-w-md p-6 text-center sm:p-8`}>
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-red-50 text-red-600 ring-1 ring-inset ring-red-600/15">
          <Icon name="alert" className="h-5 w-5" />
        </span>
        <h1 className="mt-4 text-lg font-semibold tracking-tight text-slate-950">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          We couldn&apos;t load this page. The database may be unavailable or not set up yet. If you are
          running PaperTrail locally, run{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-700">
            npm run setup
          </code>{" "}
          and try again.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
          >
            Go to orders
          </Link>
        </div>
      </div>
    </main>
  );
}
