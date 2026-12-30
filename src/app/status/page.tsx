import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { lookupCustomerOrder, type LookupResult } from "@/lib/customerStatus";
import StatusForm from "./StatusForm";
import { Brand, Icon } from "../ui";

export const metadata: Metadata = {
  title: "Track your order · PaperTrail",
};

// Runs on the server when the customer submits the form.
// The reference and email are posted, not put in the URL.
async function checkStatus(_previous: LookupResult | null, formData: FormData): Promise<LookupResult> {
  "use server";

  try {
    return await lookupCustomerOrder(prisma, formData.get("reference"), formData.get("email"));
  } catch {
    return {
      ok: false,
      error: "Sorry, we couldn't check your order right now. Please try again in a few minutes.",
    };
  }
}

export default function StatusPage() {
  return (
    <main className="min-h-screen bg-[#f4f6fa] text-slate-900">
      {/* Deep navy portal header and hero */}
      <div className="bg-[#0b1120] bg-navy-grid text-white">
        <header className="border-b border-white/[0.08]">
          <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-4 sm:px-6">
            <Brand subtitle="Document services" variant="dark" />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-xs font-medium text-slate-200">
              <Icon name="shield" className="h-3.5 w-3.5 text-indigo-300" />
              Secure lookup
            </span>
          </div>
        </header>

        <div className="mx-auto max-w-2xl px-4 pt-10 pb-24 text-center sm:px-6 sm:pt-12 sm:pb-28">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-300">
            Customer tracking portal
          </p>
          <h1 className="mt-2.5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Track your document order
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-slate-300 sm:text-[15px]">
            Enter the order reference from your confirmation and the email address used on your order
            to view current progress and your estimated due date.
          </p>
        </div>
      </div>

      {/* Overlapping lookup card and results */}
      <div className="mx-auto -mt-16 max-w-2xl px-4 pb-16 sm:px-6">
        <StatusForm action={checkStatus} />

        <footer className="mt-10 border-t border-slate-200/70 pt-5 text-center text-xs text-slate-400">
          PaperTrail · Customer order tracking portal
        </footer>
      </div>
    </main>
  );
}
