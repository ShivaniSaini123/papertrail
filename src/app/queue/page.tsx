import type { Metadata } from "next";
import Link from "next/link";
import { REFERENCE_DATE, SLA_WORKING_DAYS } from "@/lib/config";
import { buildPriorityQueue } from "@/lib/priorityQueue";
import { loadDashboardOrders } from "@/lib/operationsData";
import { formatDisplayDate, serviceLabels, stageLabels } from "@/lib/labels";
import OperationsShell from "../OperationsShell";
import { Avatar, EmptyState, Icon, PriorityBadge, StageBadge, cardClass } from "../ui";

export const metadata: Metadata = { title: "Priority queue · PaperTrail" };

// Always rank the latest data.
export const dynamic = "force-dynamic";

const rankingRules = [
  "Late, then At risk, then On track",
  "Earlier SLA due date first",
  "On hold first, then earliest workflow stage",
  "Older received date first",
  "Order reference A–Z to keep ties stable",
];

const urgencyStyles: Record<string, { edge: string; reasonBg: string }> = {
  Late: {
    edge: "border-l-red-500",
    reasonBg: "border-red-100 bg-red-50/60 text-red-900",
  },
  "At risk": {
    edge: "border-l-amber-400",
    reasonBg: "border-amber-100 bg-amber-50/60 text-amber-900",
  },
  "On track": {
    edge: "border-l-emerald-400",
    reasonBg: "border-slate-200/70 bg-slate-50/80 text-slate-700",
  },
};

export default async function QueuePage() {
  const orders = await loadDashboardOrders();
  const queue = buildPriorityQueue(orders, REFERENCE_DATE);
  const orderByReference = new Map(orders.map((order) => [order.reference, order]));
  const openCount = orders.filter((order) => order.stage !== "DELIVERED").length;

  const queueOrders = queue
    .map((entry) => ({ entry, order: orderByReference.get(entry.reference) }))
    .filter(
      (item): item is { entry: (typeof queue)[number]; order: NonNullable<typeof item.order> } =>
        Boolean(item.order)
    );

  const lateInQueue = queueOrders.filter(({ order }) => order.priority === "Late").length;
  const atRiskInQueue = queueOrders.filter(({ order }) => order.priority === "At risk").length;
  const onTrackInQueue = queueOrders.filter(({ order }) => order.priority === "On track").length;
  const queueTotal = queueOrders.length;

  return (
    <OperationsShell
      active="queue"
      title="Priority queue"
      description="The top 10 open orders operations staff should work on first, ranked deterministically."
      headerAction={
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800"
        >
          Manage on Orders
          <Icon name="arrowRight" className="h-3.5 w-3.5 text-indigo-300" />
        </Link>
      }
    >
      <div className="space-y-6">
        {/* Queue urgency summary strip */}
        {queueTotal > 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className={`${cardClass} flex items-center justify-between p-4`}>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Late in queue
                </p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-red-600">
                  {lateInQueue}
                </p>
              </div>
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-red-50 text-red-600 ring-1 ring-inset ring-red-600/15">
                <Icon name="alert" className="h-4.5 w-4.5" />
              </span>
            </div>

            <div className={`${cardClass} flex items-center justify-between p-4`}>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  At risk in queue
                </p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-amber-600">
                  {atRiskInQueue}
                </p>
              </div>
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-inset ring-amber-600/20">
                <Icon name="clock" className="h-4.5 w-4.5" />
              </span>
            </div>

            <div className={`${cardClass} flex items-center justify-between p-4`}>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  On track in queue
                </p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-emerald-700">
                  {onTrackInQueue}
                </p>
              </div>
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-600/15">
                <Icon name="check" className="h-4.5 w-4.5" />
              </span>
            </div>
          </div>
        )}

        <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
          {/* Ranked queue card */}
          <section className={`${cardClass} overflow-hidden`}>
            {/* Deep navy header matching the dashboard spotlight */}
            <div className="bg-[#0b1120] px-5 py-4 text-white sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-indigo-500/20 text-indigo-300 ring-1 ring-inset ring-indigo-400/30">
                    <Icon name="queue" className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-[15px] font-semibold tracking-tight text-white">
                      Top {queueTotal} of {openCount} open orders
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Delivered orders are excluded. Updates immediately after stage, hold, or resume actions.
                    </p>
                  </div>
                </div>
              </div>

              {/* Proportional urgency mix bar */}
              {queueTotal > 0 && (
                <div className="mt-4 flex h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                  <div
                    className="bg-red-500"
                    style={{ width: `${(lateInQueue / queueTotal) * 100}%` }}
                  />
                  <div
                    className="bg-amber-400"
                    style={{ width: `${(atRiskInQueue / queueTotal) * 100}%` }}
                  />
                  <div
                    className="bg-emerald-400"
                    style={{ width: `${(onTrackInQueue / queueTotal) * 100}%` }}
                  />
                </div>
              )}
            </div>

            {queueOrders.length === 0 ? (
              <EmptyState
                icon="check"
                title="Nothing to prioritise"
                description="All tracked orders have been delivered."
              />
            ) : (
              <ol className="divide-y divide-slate-100">
                {queueOrders.map(({ entry, order }) => {
                  const isTopThree = entry.rank <= 3;
                  const style = urgencyStyles[order.priority] ?? urgencyStyles["On track"];

                  return (
                    <li
                      key={entry.reference}
                      className={`border-l-[3px] px-5 py-4 transition-colors hover:bg-slate-50/70 sm:px-6 ${style.edge}`}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
                        {/* Rank badge */}
                        <div className="flex items-center justify-between sm:block sm:pt-0.5">
                          <span
                            className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-xs font-bold tabular-nums ${
                              isTopThree
                                ? "bg-slate-900 text-white shadow-xs"
                                : "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200"
                            }`}
                          >
                            #{entry.rank}
                          </span>
                          <div className="sm:hidden">
                            <PriorityBadge priority={order.priority} />
                          </div>
                        </div>

                        {/* Content */}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span className="font-mono text-[13px] font-semibold tracking-tight text-indigo-700">
                                {order.reference}
                              </span>
                              <Avatar name={order.customerName} size="xs" />
                              <span className="text-sm font-semibold text-slate-900">
                                {order.customerName}
                              </span>
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                {serviceLabels[order.service] ?? order.service}
                              </span>
                            </div>

                            <div className="hidden items-center gap-2 sm:flex">
                              <StageBadge
                                stage={order.stage}
                                label={stageLabels[order.stage] ?? order.stage}
                              />
                              <PriorityBadge priority={order.priority} />
                            </div>
                          </div>

                          {/* Reason callout + dates */}
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
                            <p
                              className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${style.reasonBg}`}
                            >
                              {entry.reason}
                            </p>

                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              <span className="sm:hidden">
                                <StageBadge
                                  stage={order.stage}
                                  label={stageLabels[order.stage] ?? order.stage}
                                />
                              </span>
                              <span className="inline-flex items-center gap-1.5 tabular-nums text-slate-600">
                                <Icon name="calendar" className="h-3.5 w-3.5 text-slate-400" />
                                Due <strong className="font-semibold text-slate-800">{formatDisplayDate(order.dueDate)}</strong>
                              </span>
                              <span className="text-slate-300" aria-hidden="true">
                                ·
                              </span>
                              <span className="tabular-nums text-slate-500">
                                Received {formatDisplayDate(order.receivedOn)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {/* Right sidebar: Ranking rules + SLA reference */}
          <aside className="space-y-4">
            <div className={`${cardClass} p-5`}>
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-inset ring-indigo-600/15">
                  <Icon name="queue" className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Ranking rules</h2>
                  <p className="text-[11px] text-slate-500">Applied in strict tie-break order</p>
                </div>
              </div>

              <ol className="mt-4 space-y-2.5">
                {rankingRules.map((rule, index) => (
                  <li key={rule} className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md bg-slate-900 text-[10px] font-bold tabular-nums text-white">
                      {index + 1}
                    </span>
                    <span className="text-xs leading-relaxed text-slate-700">{rule}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className={`${cardClass} p-5`}>
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200">
                  <Icon name="clock" className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Working-day SLAs</h2>
                  <p className="text-[11px] text-slate-500">Mon–Fri, received date excluded</p>
                </div>
              </div>

              <dl className="mt-4 divide-y divide-slate-100 text-xs">
                {Object.entries(SLA_WORKING_DAYS).map(([service, days]) => (
                  <div key={service} className="flex items-center justify-between py-2 first:pt-0 last:pb-0">
                    <dt className="font-medium text-slate-600">{serviceLabels[service] ?? service}</dt>
                    <dd className="font-semibold tabular-nums text-slate-900">{days} working days</dd>
                  </div>
                ))}
              </dl>
            </div>
          </aside>
        </div>
      </div>
    </OperationsShell>
  );
}
