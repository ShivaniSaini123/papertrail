"use client";

import { useActionState } from "react";
import type { CustomerOrderStatus, LookupResult } from "@/lib/customerStatus";
import { Badge, Icon, cardClass, inputClass, type IconName } from "../ui";

type CheckStatusAction = (previous: LookupResult | null, formData: FormData) => Promise<LookupResult>;

const PROGRESS_STAGES = [
  "Received",
  "Documents checked",
  "Submitted",
  "Issued",
  "Delivered",
];

const statusMeta: Record<
  CustomerOrderStatus["status"],
  {
    tone: "indigo" | "amber" | "emerald";
    icon: IconName;
    iconBg: string;
    headerBg: string;
    messageBg: string;
  }
> = {
  "In progress": {
    tone: "indigo",
    icon: "clock",
    iconBg: "bg-indigo-600 text-white shadow-xs",
    headerBg: "bg-indigo-50/45",
    messageBg: "border-indigo-100 bg-indigo-50/50 text-slate-700",
  },
  "On hold": {
    tone: "amber",
    icon: "pause",
    iconBg: "bg-amber-500 text-white shadow-xs",
    headerBg: "bg-amber-50/60",
    messageBg: "border-amber-200/80 bg-amber-50/60 text-amber-950",
  },
  Delivered: {
    tone: "emerald",
    icon: "check",
    iconBg: "bg-emerald-600 text-white shadow-xs",
    headerBg: "bg-emerald-50/50",
    messageBg: "border-emerald-200/80 bg-emerald-50/50 text-emerald-950",
  },
};

export default function StatusForm({ action }: { action: CheckStatusAction }) {
  const [result, formAction, isPending] = useActionState(action, null);

  return (
    <>
      <form
        action={formAction}
        aria-busy={isPending}
        className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_12px_32px_rgba(15,23,42,0.08)] sm:p-7"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="reference" className="block text-xs font-semibold text-slate-700">
              Order reference
            </label>
            <input
              id="reference"
              name="reference"
              placeholder="e.g. PT-1001"
              autoComplete="off"
              required
              className={`${inputClass} mt-1.5 w-full py-2.5 font-mono text-[13px]`}
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-xs font-semibold text-slate-700">
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              required
              className={`${inputClass} mt-1.5 w-full py-2.5`}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Icon name="search" className="h-4 w-4" />
          {isPending ? "Checking order status…" : "Check order status"}
        </button>

        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
          <Icon name="shield" className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span>Both reference and email are verified before showing order details.</span>
        </p>
      </form>

      {result && !result.ok && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50/90 p-4 text-sm text-red-800 shadow-xs sm:p-5"
        >
          <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-red-100 text-red-600">
            <Icon name="alert" className="h-4 w-4" />
          </span>
          <span className="leading-relaxed font-medium">{result.error}</span>
        </div>
      )}

      {result?.ok && <OrderStatusCard order={result.order} />}
    </>
  );
}

// Visual 5-step milestone stepper built strictly from the public stage and status labels.
function StageProgress({ stage, status }: { stage: string; status: CustomerOrderStatus["status"] }) {
  const currentIndex = PROGRESS_STAGES.indexOf(stage);
  if (currentIndex === -1) {
    return null;
  }

  const isDelivered = status === "Delivered";
  const isOnHold = status === "On hold";

  return (
    <div className="mt-6 border-t border-slate-100 pt-6">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-800">Order progress</span>
        <span className="font-medium tabular-nums text-slate-500">
          Step {currentIndex + 1} of {PROGRESS_STAGES.length}
        </span>
      </div>

      {/* Compact segmented bar on mobile */}
      <div className="mt-3 sm:hidden">
        <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
          {PROGRESS_STAGES.map((label, index) => {
            let barClass = "bg-slate-200";
            if (isDelivered) {
              barClass = "bg-emerald-500";
            } else if (index < currentIndex) {
              barClass = "bg-indigo-600";
            } else if (index === currentIndex) {
              barClass = isOnHold ? "bg-amber-500" : "bg-indigo-600";
            }
            return <div key={label} className={`h-2 rounded-full ${barClass}`} />;
          })}
        </div>
        <p className="mt-2 text-xs font-semibold text-slate-700">Current stage: {stage}</p>
      </div>

      {/* Connected 5-node milestone track on sm+ screens */}
      <ol className="relative mt-5 hidden grid-cols-5 sm:grid">
        {PROGRESS_STAGES.map((label, index) => {
          const isComplete = isDelivered || index < currentIndex;
          const isCurrent = !isDelivered && index === currentIndex;
          const connectorFilled = isDelivered || index < currentIndex;

          return (
            <li key={label} className="relative flex flex-col items-center text-center">
              {/* Connecting line to next step */}
              {index < PROGRESS_STAGES.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`absolute left-1/2 top-3.5 h-0.5 w-full ${
                    connectorFilled
                      ? isDelivered
                        ? "bg-emerald-500"
                        : "bg-indigo-600"
                      : "bg-slate-200"
                  }`}
                />
              )}

              {/* Step node */}
              <span
                aria-hidden="true"
                className={`relative z-10 grid h-7 w-7 place-items-center rounded-full text-xs font-semibold transition ${
                  isComplete
                    ? isDelivered
                      ? "bg-emerald-600 text-white"
                      : "bg-indigo-600 text-white"
                    : isCurrent
                      ? isOnHold
                        ? "bg-amber-500 text-white ring-4 ring-amber-100"
                        : "bg-indigo-600 text-white ring-4 ring-indigo-100"
                      : "border-2 border-slate-200 bg-white text-slate-400"
                }`}
              >
                {isComplete ? (
                  <Icon name="check" className="h-3.5 w-3.5" />
                ) : isCurrent && isOnHold ? (
                  <Icon name="pause" className="h-3 w-3" />
                ) : (
                  <span className="tabular-nums text-[11px]">{index + 1}</span>
                )}
              </span>

              <span
                className={`mt-2.5 max-w-24 text-[11px] leading-tight ${
                  isCurrent
                    ? "font-semibold text-slate-900"
                    : isComplete
                      ? "font-medium text-slate-700"
                      : "text-slate-400"
                }`}
              >
                {label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function OrderStatusCard({ order }: { order: CustomerOrderStatus }) {
  const meta = statusMeta[order.status];

  return (
    <section role="status" className={`${cardClass} mt-6 overflow-hidden`}>
      {/* Status summary header */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-5 sm:px-6 ${meta.headerBg}`}
      >
        <div className="flex items-center gap-3.5">
          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${meta.iconBg}`}>
            <Icon name={meta.icon} className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Order reference
            </p>
            <p className="font-mono text-lg font-semibold tracking-tight text-slate-950">
              {order.reference}
            </p>
          </div>
        </div>
        <Badge tone={meta.tone} dot>
          {order.status}
        </Badge>
      </div>

      {/* Body */}
      <div className="p-5 sm:p-6">
        <div className={`rounded-xl border px-4 py-3 text-sm leading-relaxed ${meta.messageBg}`}>
          {order.message}
        </div>

        <StageProgress stage={order.stage} status={order.status} />

        <dl className="mt-6 grid grid-cols-1 gap-3 border-t border-slate-100 pt-6 text-sm sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 px-4 py-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Icon name="fileText" className="h-3.5 w-3.5 text-slate-400" />
              Document service
            </dt>
            <dd className="mt-1 font-semibold text-slate-900">{order.service}</dd>
          </div>

          <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 px-4 py-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Icon name="layers" className="h-3.5 w-3.5 text-slate-400" />
              Current stage
            </dt>
            <dd className="mt-1 font-semibold text-slate-900">{order.stage}</dd>
          </div>

          <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 px-4 py-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Icon name="calendar" className="h-3.5 w-3.5 text-slate-400" />
              Received on
            </dt>
            <dd className="mt-1 font-semibold tabular-nums text-slate-900">{order.receivedOn}</dd>
          </div>

          <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 px-4 py-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-indigo-700/80">
              <Icon name="clock" className="h-3.5 w-3.5 text-indigo-500" />
              Estimated due date
            </dt>
            <dd className="mt-1 font-semibold tabular-nums text-slate-950">
              {order.estimatedDueDate}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
