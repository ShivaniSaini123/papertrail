"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { canHold, canResume, getNextStage, sendOrderAction } from "@/lib/orderActions";
import { describeHistoryAction, describeHistoryNote } from "@/lib/history";
import { formatDisplayDate, serviceLabels, stageLabels } from "@/lib/labels";
import type { DashboardOrder } from "@/lib/operationsData";
import type { QueueEntry } from "@/lib/priorityQueue";
import LocalTime from "./LocalTime";
import {
  Avatar,
  Badge,
  EmptyState,
  Icon,
  PriorityBadge,
  SectionHeader,
  StageBadge,
  cardClass,
  inputClass,
  tdClass,
  thClass,
} from "./ui";

const priorityFilters = [
  { value: "All orders", label: "All" },
  { value: "Late", label: "Late" },
  { value: "At risk", label: "At risk" },
  { value: "On track", label: "On track" },
  { value: "Delivered", label: "Delivered" },
] as const;

// How many queue entries the dashboard previews (the full top 10 is on /queue).
const QUEUE_PREVIEW_SIZE = 5;

// Small SVG radial gauge used inside KPI cards (purely visual, no chart library).
function RadialGauge({
  percent,
  strokeClass,
  trackClass = "stroke-slate-100",
}: {
  percent: number;
  strokeClass: string;
  trackClass?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative grid h-12 w-12 shrink-0 place-items-center" aria-hidden="true">
      <svg viewBox="0 0 44 44" className="h-12 w-12 -rotate-90">
        <circle cx="22" cy="22" r={radius} fill="none" strokeWidth="4" className={trackClass} />
        <circle
          cx="22"
          cy="22"
          r={radius}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={strokeClass}
        />
      </svg>
      <span className="absolute text-[10px] font-semibold tabular-nums text-slate-700">
        {clamped}%
      </span>
    </div>
  );
}

export default function OrdersDashboard({
  orders,
  priorityQueue,
}: {
  orders: DashboardOrder[];
  priorityQueue: QueueEntry[]; // already ranked on the server
}) {
  const router = useRouter();
  const [selectedStage, setSelectedStage] = useState("ALL");
  const [selectedPriority, setSelectedPriority] = useState("All orders");

  // Order actions
  const [changedBy, setChangedBy] = useState("");
  const [busyReference, setBusyReference] = useState<string | null>(null);
  const [holdFormReference, setHoldFormReference] = useState<string | null>(null);
  const [holdReason, setHoldReason] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [historyReference, setHistoryReference] = useState<string | null>(null);

  // Sends one action to the API, shows the result, and reloads the order data on success.
  async function runAction(
    reference: string,
    action: "stage" | "hold" | "resume",
    fields: Record<string, string>,
    successText: (toStage: string) => string
  ) {
    const name = changedBy.trim();
    if (!name) {
      setMessage({ type: "error", text: 'Enter your name in "Acting as" before changing an order.' });
      return;
    }

    setBusyReference(reference);
    setMessage(null);

    const result = await sendOrderAction(
      `/api/orders/${encodeURIComponent(reference)}/${action}`,
      { ...fields, changedBy: name }
    );

    setBusyReference(null);

    if (!result.ok) {
      setMessage({ type: "error", text: result.error });
      return;
    }

    const toStage = String(result.data.toStage);
    setMessage({ type: "success", text: successText(stageLabels[toStage] ?? toStage) });
    setHoldFormReference(null);
    setHoldReason("");
    // Re-runs the Server Component, so the table, cards and priorities update.
    router.refresh();
  }

  function moveToNextStage(order: DashboardOrder) {
    const nextStage = getNextStage(order.stage);
    if (!nextStage) {
      return;
    }
    runAction(order.reference, "stage", { newStage: nextStage }, (label) =>
      `${order.reference} moved to ${label}.`
    );
  }

  function confirmHold(order: DashboardOrder) {
    if (!holdReason.trim()) {
      setMessage({ type: "error", text: "Enter a reason before putting an order on hold." });
      return;
    }
    runAction(order.reference, "hold", { reason: holdReason }, () =>
      `${order.reference} is now on hold.`
    );
  }

  function resume(order: DashboardOrder) {
    runAction(order.reference, "resume", {}, (label) =>
      `${order.reference} resumed at ${label}.`
    );
  }

  const filteredOrders = orders.filter((order) => {
    const matchesStage = selectedStage === "ALL" || order.stage === selectedStage;
    const matchesPriority = selectedPriority === "All orders" || order.priority === selectedPriority;
    return matchesStage && matchesPriority;
  });

  // Derived display counts from existing server-calculated priorities.
  const lateCount = orders.filter((order) => order.priority === "Late").length;
  const atRiskCount = orders.filter((order) => order.priority === "At risk").length;
  const onTrackCount = orders.filter((order) => order.priority === "On track").length;
  const deliveredCount = orders.filter((order) => order.stage === "DELIVERED").length;
  const openCount = orders.length - deliveredCount;

  const lateShare = openCount > 0 ? Math.round((lateCount / openCount) * 100) : 0;
  const atRiskShare = openCount > 0 ? Math.round((atRiskCount / openCount) * 100) : 0;
  const deliveredShare = orders.length > 0 ? Math.round((deliveredCount / orders.length) * 100) : 0;

  const priorityCounts: Record<string, number> = {
    "All orders": orders.length,
    Late: lateCount,
    "At risk": atRiskCount,
    "On track": onTrackCount,
    Delivered: deliveredCount,
  };

  const filtersActive = selectedStage !== "ALL" || selectedPriority !== "All orders";
  const hasOperatorName = changedBy.trim().length > 0;

  return (
    <div className="space-y-6">
      {/* Row 1: Visual KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Open orders + proportional SLA health bar */}
        <div className={`${cardClass} flex flex-col justify-between p-5 transition hover:border-slate-300/90`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Open orders
              </p>
              <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums text-slate-950">
                {openCount}
              </p>
            </div>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-inset ring-indigo-600/15">
              <Icon name="orders" className="h-4.5 w-4.5" />
            </span>
          </div>

          <div className="mt-4">
            <div className="flex h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
              {openCount > 0 && (
                <>
                  <div
                    className="bg-red-500 transition-all"
                    style={{ width: `${(lateCount / openCount) * 100}%` }}
                  />
                  <div
                    className="bg-amber-400 transition-all"
                    style={{ width: `${(atRiskCount / openCount) * 100}%` }}
                  />
                  <div
                    className="bg-emerald-500 transition-all"
                    style={{ width: `${(onTrackCount / openCount) * 100}%` }}
                  />
                </>
              )}
            </div>
            <p className="mt-2 text-[11px] tabular-nums text-slate-500">
              {lateCount} late · {atRiskCount} at risk · {onTrackCount} on track
            </p>
          </div>
        </div>

        {/* KPI 2: Late orders + radial percentage gauge */}
        <div className={`${cardClass} flex flex-col justify-between p-5 transition hover:border-slate-300/90`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Late orders
              </p>
              <p
                className={`mt-2 text-3xl font-semibold tracking-tight tabular-nums ${
                  lateCount > 0 ? "text-red-600" : "text-slate-950"
                }`}
              >
                {lateCount}
              </p>
            </div>
            <RadialGauge
              percent={lateShare}
              strokeClass={lateCount > 0 ? "stroke-red-500" : "stroke-slate-300"}
              trackClass="stroke-red-50"
            />
          </div>
          <div className="mt-4 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-500">Of open workload</span>
            <Badge tone={lateCount > 0 ? "red" : "emerald"}>
              {lateCount > 0 ? "Past SLA" : "All on time"}
            </Badge>
          </div>
        </div>

        {/* KPI 3: At risk + radial percentage gauge */}
        <div className={`${cardClass} flex flex-col justify-between p-5 transition hover:border-slate-300/90`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                At risk
              </p>
              <p
                className={`mt-2 text-3xl font-semibold tracking-tight tabular-nums ${
                  atRiskCount > 0 ? "text-amber-600" : "text-slate-950"
                }`}
              >
                {atRiskCount}
              </p>
            </div>
            <RadialGauge
              percent={atRiskShare}
              strokeClass={atRiskCount > 0 ? "stroke-amber-500" : "stroke-slate-300"}
              trackClass="stroke-amber-50"
            />
          </div>
          <div className="mt-4 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-500">Due window</span>
            <Badge tone="amber">≤ 2 working days</Badge>
          </div>
        </div>

        {/* KPI 4: Total orders + delivery completion bar */}
        <div className={`${cardClass} flex flex-col justify-between p-5 transition hover:border-slate-300/90`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Total tracked
              </p>
              <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums text-slate-950">
                {orders.length}
              </p>
            </div>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200">
              <Icon name="layers" className="h-4.5 w-4.5" />
            </span>
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500">{deliveredCount} delivered</span>
              <span className="font-semibold tabular-nums text-slate-700">{deliveredShare}%</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all"
                style={{ width: `${deliveredShare}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Operations Spotlight — Priority Queue (left) + Stage Pipeline (right) */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <QueuePreview queue={priorityQueue} orders={orders} />
        </div>
        <div className="xl:col-span-4">
          <StagePipeline
            orders={orders}
            selectedStage={selectedStage}
            onSelectStage={(code) => setSelectedStage(selectedStage === code ? "ALL" : code)}
          />
        </div>
      </div>

      {/* Row 3: All Orders workspace table */}
      <section className={`${cardClass} overflow-hidden`}>
        <SectionHeader
          icon="orders"
          title="All orders"
          description="Advance workflow stages, place holds with a reason, resume orders, and inspect history."
        >
          <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold tabular-nums text-slate-700">
            {filteredOrders.length} of {orders.length} shown
          </span>
        </SectionHeader>

        {/* Toolbar: priority filter pills + stage select + operator identity */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 bg-slate-50/70 px-5 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            {/* Segmented priority filter */}
            <div
              role="group"
              aria-label="Filter by priority"
              className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/90 bg-white p-1 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            >
              {priorityFilters.map((filter) => {
                const isSelected = selectedPriority === filter.value;
                return (
                  <button
                    key={filter.value}
                    type="button"
                    onClick={() => setSelectedPriority(filter.value)}
                    aria-pressed={isSelected}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                      isSelected
                        ? "bg-slate-900 font-semibold text-white shadow-xs"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <span>{filter.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                        isSelected ? "bg-white/15 text-white" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {priorityCounts[filter.value] ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Stage select */}
            <select
              aria-label="Filter by stage"
              value={selectedStage}
              onChange={(event) => setSelectedStage(event.target.value)}
              className={`${inputClass} py-1.5 text-xs font-medium`}
            >
              <option value="ALL">All stages</option>
              {Object.entries(stageLabels).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>

            {filtersActive && (
              <button
                type="button"
                onClick={() => {
                  setSelectedStage("ALL");
                  setSelectedPriority("All orders");
                }}
                className="rounded-lg px-2 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50"
              >
                Reset
              </button>
            )}
          </div>

          {/* Operator identity control */}
          <label className="flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/15">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                hasOperatorName ? "bg-emerald-500" : "bg-amber-400"
              }`}
              aria-hidden="true"
            />
            <span className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Acting as
            </span>
            <input
              value={changedBy}
              onChange={(event) => setChangedBy(event.target.value)}
              placeholder="Enter your name"
              aria-label="Acting as"
              className="w-40 bg-transparent text-xs font-medium text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-400 sm:w-44"
            />
          </label>
        </div>

        {/* Action feedback banner */}
        {message && (
          <div
            role="status"
            className={`flex items-center gap-2.5 border-b px-5 py-3 text-sm font-medium sm:px-6 ${
              message.type === "success"
                ? "border-emerald-200 bg-emerald-50/90 text-emerald-800"
                : "border-red-200 bg-red-50/90 text-red-700"
            }`}
          >
            <Icon name={message.type === "success" ? "check" : "alert"} className="h-4 w-4 shrink-0" />
            <span className="flex-1">{message.text}</span>
            <button
              type="button"
              onClick={() => setMessage(null)}
              className="rounded-md px-2 py-0.5 text-xs font-semibold opacity-75 transition hover:bg-black/5 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200/80 text-sm">
            <thead className="bg-slate-50/80">
              <tr>
                <th className={thClass}>Order</th>
                <th className={thClass}>Customer</th>
                <th className={thClass}>Service</th>
                <th className={thClass}>Stage</th>
                <th className={thClass}>Due date</th>
                <th className={thClass}>Priority</th>
                <th className={thClass}>Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredOrders.map((order) => {
                const isHistoryOpen = historyReference === order.reference;
                const dueDateTone =
                  order.priority === "Late"
                    ? "font-semibold text-red-700"
                    : order.priority === "At risk"
                      ? "font-medium text-amber-800"
                      : "text-slate-600";

                return (
                  <Fragment key={order.reference}>
                    <tr
                      className={`transition-colors hover:bg-slate-50/80 ${
                        isHistoryOpen ? "bg-indigo-50/35" : ""
                      }`}
                    >
                      <td className={tdClass}>
                        <div className="flex flex-col items-start gap-1">
                          <span className="font-mono text-[13px] font-semibold tracking-tight text-indigo-700">
                            {order.reference}
                          </span>
                          <button
                            type="button"
                            onClick={() => setHistoryReference(isHistoryOpen ? null : order.reference)}
                            aria-expanded={isHistoryOpen}
                            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium transition ${
                              isHistoryOpen
                                ? "bg-indigo-100 text-indigo-800"
                                : order.history.length > 0
                                  ? "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                            }`}
                          >
                            <Icon
                              name="chevronDown"
                              className={`h-3 w-3 transition-transform ${isHistoryOpen ? "rotate-180" : ""}`}
                            />
                            {isHistoryOpen ? "Hide" : "History"}
                            <span className="tabular-nums opacity-80">({order.history.length})</span>
                          </button>
                        </div>
                      </td>

                      <td className={tdClass}>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={order.customerName} />
                          <span className="font-medium text-slate-900">{order.customerName}</span>
                        </div>
                      </td>

                      <td className={`${tdClass} text-slate-600`}>
                        {serviceLabels[order.service] ?? order.service}
                      </td>

                      <td className={tdClass}>
                        <StageBadge stage={order.stage} label={stageLabels[order.stage] ?? order.stage} />
                      </td>

                      <td className={`${tdClass} tabular-nums ${dueDateTone}`}>
                        {formatDisplayDate(order.dueDate)}
                      </td>

                      <td className={tdClass}>
                        <PriorityBadge priority={order.priority} />
                      </td>

                      <td className={tdClass}>
                        <OrderActions
                          order={order}
                          disabled={busyReference !== null}
                          isBusy={busyReference === order.reference}
                          isHoldFormOpen={holdFormReference === order.reference}
                          holdReason={holdReason}
                          onHoldReasonChange={setHoldReason}
                          onMoveToNextStage={() => moveToNextStage(order)}
                          onOpenHoldForm={() => {
                            setHoldFormReference(order.reference);
                            setHoldReason("");
                          }}
                          onCancelHold={() => setHoldFormReference(null)}
                          onConfirmHold={() => confirmHold(order)}
                          onResume={() => resume(order)}
                        />
                      </td>
                    </tr>
                    {isHistoryOpen && (
                      <tr>
                        <td
                          colSpan={7}
                          className="border-t border-indigo-100 bg-slate-50/90 px-5 py-5 sm:px-6"
                        >
                          <OrderHistory order={order} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>

          {filteredOrders.length === 0 && (
            <EmptyState
              icon="search"
              title="No orders match these filters"
              description={filtersActive ? "Try a different stage or priority filter." : "There are no orders yet."}
            >
              {filtersActive && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStage("ALL");
                    setSelectedPriority("All orders");
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-indigo-700 shadow-xs transition hover:border-indigo-200 hover:bg-indigo-50"
                >
                  Clear filters
                </button>
              )}
            </EmptyState>
          )}
        </div>
      </section>
    </div>
  );
}

// ---------- Stage Pipeline Card ----------

const pipelineOrder = [
  { code: "RECEIVED", bar: "bg-indigo-500" },
  { code: "DOCS_CHECKED", bar: "bg-indigo-500" },
  { code: "SUBMITTED", bar: "bg-indigo-600" },
  { code: "ISSUED", bar: "bg-sky-500" },
  { code: "ON_HOLD", bar: "bg-amber-500" },
  { code: "DELIVERED", bar: "bg-emerald-500" },
] as const;

function StagePipeline({
  orders,
  selectedStage,
  onSelectStage,
}: {
  orders: DashboardOrder[];
  selectedStage: string;
  onSelectStage: (stage: string) => void;
}) {
  const total = orders.length;

  return (
    <section className={`${cardClass} flex h-full flex-col overflow-hidden`}>
      <SectionHeader
        icon="layers"
        title="Workflow pipeline"
        description="Click a stage to filter the table."
      />

      <div className="flex flex-1 flex-col justify-center space-y-2 p-5">
        {pipelineOrder.map(({ code, bar }) => {
          const count = orders.filter((order) => order.stage === code).length;
          const percent = total > 0 ? Math.round((count / total) * 100) : 0;
          const isSelected = selectedStage === code;

          return (
            <button
              key={code}
              type="button"
              onClick={() => onSelectStage(code)}
              aria-pressed={isSelected}
              className={`w-full rounded-xl px-3 py-2 text-left transition ${
                isSelected
                  ? "bg-indigo-50/90 ring-1 ring-inset ring-indigo-300"
                  : "hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className={`font-medium ${isSelected ? "text-indigo-800" : "text-slate-700"}`}>
                  {stageLabels[code]}
                </span>
                <span className="font-semibold tabular-nums text-slate-900">
                  {count}
                  <span className="ml-1 font-normal text-slate-400">({percent}%)</span>
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                <div
                  className={`h-full rounded-full transition-all ${bar}`}
                  style={{ width: `${percent}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ---------- Priority Queue Spotlight ----------

const queueEdgeByPriority: Record<string, string> = {
  Late: "border-l-red-500",
  "At risk": "border-l-amber-400",
  "On track": "border-l-emerald-400",
};

function QueuePreview({ queue, orders }: { queue: QueueEntry[]; orders: DashboardOrder[] }) {
  const preview = queue.slice(0, QUEUE_PREVIEW_SIZE);

  return (
    <section className={`${cardClass} flex h-full flex-col overflow-hidden`}>
      {/* Rich navy-tinted spotlight header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-[#0b1120] px-5 py-4 text-white sm:px-6">
        <div className="flex items-center gap-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-indigo-500/20 text-indigo-300 ring-1 ring-inset ring-indigo-400/30">
            <Icon name="queue" className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-white">
              Priority queue · Work on first
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Top {preview.length} urgent open orders right now. Independent of table filters.
            </p>
          </div>
        </div>
        <Link
          href="/queue"
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white ring-1 ring-inset ring-white/15 transition hover:bg-white/15"
        >
          View full top {queue.length}
          <Icon name="arrowRight" className="h-3.5 w-3.5 text-indigo-300" />
        </Link>
      </div>

      {preview.length === 0 ? (
        <EmptyState icon="check" title="Nothing to prioritise" description="All orders have been delivered." />
      ) : (
        <ol className="divide-y divide-slate-100">
          {preview.map((entry) => {
            const order = orders.find((o) => o.reference === entry.reference);
            const leftEdge = order
              ? queueEdgeByPriority[order.priority] ?? "border-l-slate-200"
              : "border-l-slate-200";
            const isTopThree = entry.rank <= 3;

            return (
              <li
                key={entry.reference}
                className={`border-l-[3px] px-5 py-3.5 transition-colors hover:bg-slate-50/80 sm:px-6 ${leftEdge}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-semibold tabular-nums ${
                        isTopThree
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200"
                      }`}
                    >
                      #{entry.rank}
                    </span>
                    <span className="font-mono text-[13px] font-semibold tracking-tight text-indigo-700">
                      {entry.reference}
                    </span>
                    {order && (
                      <span className="flex items-center gap-2">
                        <Avatar name={order.customerName} size="xs" />
                        <span className="text-sm font-medium text-slate-900">{order.customerName}</span>
                      </span>
                    )}
                  </div>

                  {order && (
                    <div className="flex items-center gap-2">
                      <StageBadge stage={order.stage} label={stageLabels[order.stage] ?? order.stage} />
                      <PriorityBadge priority={order.priority} />
                    </div>
                  )}
                </div>

                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 pl-10 text-xs text-slate-500">
                  <span>{entry.reason}</span>
                  {order && (
                    <span className="tabular-nums text-slate-400">
                      {serviceLabels[order.service] ?? order.service}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

// ---------- Row Actions & Inline History ----------

const buttonStyle =
  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition disabled:cursor-not-allowed disabled:opacity-50";

function OrderActions({
  order,
  disabled,
  isBusy,
  isHoldFormOpen,
  holdReason,
  onHoldReasonChange,
  onMoveToNextStage,
  onOpenHoldForm,
  onCancelHold,
  onConfirmHold,
  onResume,
}: {
  order: DashboardOrder;
  disabled: boolean;
  isBusy: boolean;
  isHoldFormOpen: boolean;
  holdReason: string;
  onHoldReasonChange: (value: string) => void;
  onMoveToNextStage: () => void;
  onOpenHoldForm: () => void;
  onCancelHold: () => void;
  onConfirmHold: () => void;
  onResume: () => void;
}) {
  if (isHoldFormOpen) {
    return (
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          onConfirmHold();
        }}
      >
        <input
          value={holdReason}
          onChange={(event) => onHoldReasonChange(event.target.value)}
          placeholder="Reason for hold"
          aria-label={`Hold reason for ${order.reference}`}
          autoFocus
          className={`${inputClass} w-48 py-1.5 text-xs`}
        />
        <button
          type="submit"
          disabled={disabled}
          className={`${buttonStyle} border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100`}
        >
          {isBusy ? "Saving…" : "Confirm hold"}
        </button>
        <button
          type="button"
          onClick={onCancelHold}
          disabled={disabled}
          className={`${buttonStyle} border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50`}
        >
          Cancel
        </button>
      </form>
    );
  }

  const nextStage = getNextStage(order.stage);
  const showHold = canHold(order.stage);
  const showResume = canResume(order.stage, order.heldFrom);

  if (!nextStage && !showHold && !showResume) {
    return <span className="text-xs font-medium text-slate-400">Completed</span>;
  }

  if (isBusy) {
    return <span className="text-xs font-medium text-indigo-600">Saving…</span>;
  }

  return (
    <div className="flex items-center gap-2">
      {nextStage && (
        <button
          type="button"
          onClick={onMoveToNextStage}
          disabled={disabled}
          className={`${buttonStyle} border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-700`}
        >
          Move to {stageLabels[nextStage]}
        </button>
      )}
      {showHold && (
        <button
          type="button"
          onClick={onOpenHoldForm}
          disabled={disabled}
          className={`${buttonStyle} border-slate-200 bg-white text-slate-700 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800`}
        >
          Hold
        </button>
      )}
      {showResume && (
        <button
          type="button"
          onClick={onResume}
          disabled={disabled}
          className={`${buttonStyle} border-emerald-200 bg-emerald-50 text-emerald-800 hover:border-emerald-300 hover:bg-emerald-100`}
        >
          <Icon name="play" className="h-3 w-3" />
          Resume to {stageLabels[order.heldFrom ?? ""] ?? order.heldFrom}
        </button>
      )}
    </div>
  );
}

const historyActionMeta = {
  "Stage advanced": { tone: "indigo" as const, dot: "bg-indigo-600" },
  "Put on hold": { tone: "amber" as const, dot: "bg-amber-500" },
  Resumed: { tone: "emerald" as const, dot: "bg-emerald-500" },
};

// Mini timeline shown inside an expanded table row. Newest entries first.
function OrderHistory({ order }: { order: DashboardOrder }) {
  return (
    <div className="max-w-3xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Timeline for <span className="font-mono text-slate-800">{order.reference}</span>
        </p>
        <Link
          href="/activity"
          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-800 hover:underline"
        >
          Global activity log
          <Icon name="arrowRight" className="h-3.5 w-3.5" />
        </Link>
      </div>

      {order.stage === "ON_HOLD" && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200/90 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
          <Icon name="pause" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>
            {order.holdReason
              ? `Current hold reason: ${order.holdReason}`
              : "Current hold reason: none recorded (imported order)."}
          </span>
        </div>
      )}

      {order.history.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-3 text-sm text-slate-500">
          No changes recorded yet. Stage changes, holds, and resumes made here will appear in this timeline.
        </p>
      ) : (
        <ol className="relative space-y-3 pl-5 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
          {order.history.map((entry) => {
            const action = describeHistoryAction(entry);
            const meta = historyActionMeta[action];
            const note = describeHistoryNote(entry);
            return (
              <li key={entry.id} className="relative">
                <span
                  aria-hidden="true"
                  className={`absolute -left-5 top-3.5 h-3 w-3 rounded-full ring-4 ring-slate-50 ${meta.dot}`}
                />
                <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={meta.tone}>{action}</Badge>
                      <span className="inline-flex items-center gap-1.5">
                        <StageBadge stage={entry.fromStage} label={stageLabels[entry.fromStage] ?? entry.fromStage} />
                        <Icon name="arrowRight" className="h-3 w-3 text-slate-400" />
                        <StageBadge stage={entry.toStage} label={stageLabels[entry.toStage] ?? entry.toStage} />
                      </span>
                    </div>
                    <LocalTime iso={entry.changedAt} className="text-xs tabular-nums text-slate-500" />
                  </div>
                  <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-500">
                    <Avatar name={entry.changedBy} size="xs" />
                    <span>
                      Updated by <strong className="font-medium text-slate-700">{entry.changedBy}</strong>
                    </span>
                  </div>
                  {note && (
                    <p className="mt-2 rounded-lg border border-amber-200/70 bg-amber-50/70 px-3 py-1.5 text-xs text-amber-900">
                      {note}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
