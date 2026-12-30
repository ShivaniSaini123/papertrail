import type { Metadata } from "next";
import Link from "next/link";
import { ACTIVITY_LIMIT, loadActivity } from "@/lib/operationsData";
import { describeHistoryAction, describeHistoryNote } from "@/lib/history";
import { stageLabels } from "@/lib/labels";
import OperationsShell from "../OperationsShell";
import LocalTime from "../LocalTime";
import {
  Avatar,
  Badge,
  EmptyState,
  Icon,
  SectionHeader,
  StageBadge,
  cardClass,
  type IconName,
} from "../ui";

export const metadata: Metadata = { title: "Activity history · PaperTrail" };

// Always read the latest history.
export const dynamic = "force-dynamic";

const actionMeta: Record<
  ReturnType<typeof describeHistoryAction>,
  { tone: "indigo" | "amber" | "emerald"; icon: IconName; nodeClass: string }
> = {
  "Stage advanced": {
    tone: "indigo",
    icon: "arrowRight",
    nodeClass: "bg-indigo-600 text-white ring-indigo-100",
  },
  "Put on hold": {
    tone: "amber",
    icon: "pause",
    nodeClass: "bg-amber-500 text-white ring-amber-100",
  },
  Resumed: {
    tone: "emerald",
    icon: "play",
    nodeClass: "bg-emerald-600 text-white ring-emerald-100",
  },
};

export default async function ActivityPage() {
  const { entries, total } = await loadActivity();

  // Display-only breakdown of the loaded timeline entries.
  const advancedCount = entries.filter((e) => describeHistoryAction(e) === "Stage advanced").length;
  const heldCount = entries.filter((e) => describeHistoryAction(e) === "Put on hold").length;
  const resumedCount = entries.filter((e) => describeHistoryAction(e) === "Resumed").length;

  return (
    <OperationsShell
      active="activity"
      title="Activity history"
      description="Complete operations audit log of every stage change, hold, and resume, newest first."
      headerAction={
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800"
        >
          Back to orders
          <Icon name="arrowRight" className="h-3.5 w-3.5 text-indigo-300" />
        </Link>
      }
    >
      <div className="space-y-6">
        {/* Audit summary strip */}
        {entries.length > 0 && (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className={`${cardClass} p-4`}>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Total events
              </p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-slate-950">{total}</p>
            </div>
            <div className={`${cardClass} p-4`}>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Stage advances
              </p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-indigo-700">
                {advancedCount}
              </p>
            </div>
            <div className={`${cardClass} p-4`}>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Holds placed
              </p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-amber-600">{heldCount}</p>
            </div>
            <div className={`${cardClass} p-4`}>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Orders resumed
              </p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-emerald-700">
                {resumedCount}
              </p>
            </div>
          </div>
        )}

        {/* Main timeline card */}
        <section className={`${cardClass} overflow-hidden`}>
          <SectionHeader
            icon="activity"
            title="Operations timeline"
            description={
              total > entries.length
                ? `Showing the latest ${entries.length} of ${total} recorded changes.`
                : `${total} ${total === 1 ? "change" : "changes"} recorded across all orders.`
            }
          />

          {entries.length === 0 ? (
            <EmptyState
              icon="activity"
              title="No activity recorded yet"
              description="Stage changes, holds, and resumes made on the Orders page will appear in this timeline. Imported sample orders start with no history."
            >
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
              >
                Go to orders
                <Icon name="arrowRight" className="h-3.5 w-3.5" />
              </Link>
            </EmptyState>
          ) : (
            <div className="p-5 sm:p-6">
              <ol className="relative space-y-5 before:absolute before:left-4 before:top-5 before:bottom-5 before:w-0.5 before:bg-slate-200/80">
                {entries.map((entry) => {
                  const action = describeHistoryAction(entry);
                  const meta = actionMeta[action];
                  const note = describeHistoryNote(entry);

                  return (
                    <li key={entry.id} className="relative pl-12 sm:pl-14">
                      {/* Circular timeline medallion */}
                      <span
                        aria-hidden="true"
                        className={`absolute left-0 top-2 grid h-8 w-8 place-items-center rounded-full shadow-xs ring-4 ${meta.nodeClass}`}
                      >
                        <Icon name={meta.icon} className="h-3.5 w-3.5" />
                      </span>

                      {/* Event card */}
                      <div className="rounded-xl border border-slate-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-slate-300/90">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <Badge tone={meta.tone}>{action}</Badge>
                            <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold tracking-tight text-indigo-700 ring-1 ring-inset ring-indigo-600/15">
                              {entry.orderRef}
                            </span>
                            <span className="text-sm font-semibold text-slate-900">
                              {entry.customerName}
                            </span>
                          </div>
                          <LocalTime
                            iso={entry.changedAt}
                            className="inline-flex items-center gap-1.5 text-xs font-medium tabular-nums text-slate-500"
                          />
                        </div>

                        {/* Stage transition + operator strip */}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50/90 px-3.5 py-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <StageBadge
                              stage={entry.fromStage}
                              label={stageLabels[entry.fromStage] ?? entry.fromStage}
                            />
                            <Icon name="arrowRight" className="h-3.5 w-3.5 text-slate-400" />
                            <StageBadge
                              stage={entry.toStage}
                              label={stageLabels[entry.toStage] ?? entry.toStage}
                            />
                          </div>

                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <Avatar name={entry.changedBy} size="xs" />
                            <span>
                              By <strong className="font-semibold text-slate-700">{entry.changedBy}</strong>
                            </span>
                          </div>
                        </div>

                        {note && (
                          <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200/80 bg-amber-50/80 px-3.5 py-2.5 text-xs font-medium text-amber-900">
                            <Icon name="alert" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                            <span>{note}</span>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </section>

        <p className="text-xs text-slate-500">
          Timestamps appear in your local timezone. Up to the latest {ACTIVITY_LIMIT} changes are displayed.
        </p>
      </div>
    </OperationsShell>
  );
}
