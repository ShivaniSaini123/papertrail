// Shared workspace shell: deep-navy desktop sidebar, sticky top utility bar,
// responsive mobile drawer/bar, and structured page header. Server Component.

import type { ReactNode } from "react";
import Link from "next/link";
import { getTodayLabels } from "@/lib/labels";
import { Brand, Icon, type IconName } from "./ui";

export type OperationsPage = "orders" | "activity" | "queue";

const navItems: { page: OperationsPage; href: string; label: string; icon: IconName }[] = [
  { page: "orders", href: "/", label: "Orders", icon: "orders" },
  { page: "activity", href: "/activity", label: "Activity history", icon: "activity" },
  { page: "queue", href: "/queue", label: "Priority queue", icon: "queue" },
];

const pageBreadcrumb: Record<OperationsPage, string> = {
  orders: "Orders",
  activity: "Activity history",
  queue: "Priority queue",
};

function SidebarLink({
  href,
  label,
  icon,
  isActive,
}: {
  href: string;
  label: string;
  icon: IconName;
  isActive: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
        isActive
          ? "bg-white/[0.09] font-semibold text-white ring-1 ring-inset ring-white/[0.10]"
          : "font-medium text-slate-400 hover:bg-white/[0.05] hover:text-slate-100"
      }`}
    >
      {isActive && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-indigo-400"
        />
      )}
      <Icon
        name={icon}
        className={`h-4 w-4 shrink-0 transition-colors ${
          isActive ? "text-indigo-300" : "text-slate-500 group-hover:text-slate-300"
        }`}
      />
      <span>{label}</span>
    </Link>
  );
}

function MobileNavLink({
  href,
  label,
  icon,
  isActive,
}: {
  href: string;
  label: string;
  icon: IconName;
  isActive: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
        isActive
          ? "bg-indigo-500/20 text-white ring-1 ring-inset ring-indigo-400/35"
          : "text-slate-300 hover:bg-white/10 hover:text-white"
      }`}
    >
      <Icon name={icon} className={`h-3.5 w-3.5 ${isActive ? "text-indigo-300" : "text-slate-400"}`} />
      {label}
    </Link>
  );
}

export default function OperationsShell({
  active,
  title,
  description,
  headerAction,
  children,
}: {
  active: OperationsPage;
  title: string;
  description: string;
  headerAction?: ReactNode;
  children: ReactNode;
}) {
  const today = getTodayLabels();

  return (
    <div className="min-h-screen bg-[#f4f6fa] text-slate-900 md:flex">
      {/* Deep navy sidebar (desktop) */}
      <aside className="hidden md:block md:w-64 md:shrink-0 md:bg-[#0b1120] md:text-slate-100">
        <div className="sticky top-0 flex h-screen flex-col border-r border-white/[0.06] px-4 py-5">
          <div className="px-1">
            <Link
              href="/"
              className="inline-block rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              <Brand subtitle="Document operations" variant="dark" />
            </Link>
          </div>

          <nav aria-label="Main" className="mt-8 space-y-1">
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              Operations
            </p>
            {navItems.map((item) => (
              <SidebarLink key={item.page} {...item} isActive={item.page === active} />
            ))}

            <div className="pt-6">
              <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                Customer portal
              </p>
              <SidebarLink href="/status" label="Order status lookup" icon="external" isActive={false} />
            </div>
          </nav>

          {/* Business date card */}
          <div className="mt-auto rounded-xl border border-white/[0.08] bg-white/[0.04] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                <Icon name="calendar" className="h-3.5 w-3.5 text-indigo-400" />
                Business date
              </span>
              <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-sm font-semibold tabular-nums text-white">{today.short}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              Working-day SLAs and queue ranks calculate from this date.
            </p>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky navy header (mobile) */}
        <div className="sticky top-0 z-30 bg-[#0b1120] text-white shadow-sm md:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <Link href="/">
              <Brand subtitle="Document operations" variant="dark" />
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium tabular-nums text-slate-200">
              <Icon name="calendar" className="h-3 w-3 text-indigo-300" />
              {today.short}
            </span>
          </div>
          <nav aria-label="Main" className="flex gap-1.5 overflow-x-auto border-t border-white/[0.06] px-3 py-2">
            {navItems.map((item) => (
              <MobileNavLink key={item.page} {...item} isActive={item.page === active} />
            ))}
            <MobileNavLink href="/status" label="Customer portal" icon="external" isActive={false} />
          </nav>
        </div>

        {/* Sticky top utility bar (desktop) */}
        <div className="sticky top-0 z-20 hidden h-14 items-center justify-between border-b border-slate-200/80 bg-white/85 px-6 backdrop-blur-md md:flex lg:px-8">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-medium text-slate-400">Workspace</span>
            <span className="text-slate-300">/</span>
            <span className="font-semibold text-slate-800">{pageBreadcrumb[active]}</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" aria-hidden="true" />
              <span className="tabular-nums">{today.long}</span>
            </div>
            <Link
              href="/status"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-indigo-200 hover:bg-indigo-50/50 hover:text-indigo-700"
            >
              Customer portal
              <Icon name="external" className="h-3.5 w-3.5 text-slate-400" />
            </Link>
          </div>
        </div>

        {/* Main workspace canvas */}
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-[26px]">
                {title}
              </h1>
              <p className="mt-1 text-sm text-slate-500">{description}</p>
            </div>
            {headerAction && <div>{headerAction}</div>}
          </header>

          {children}

          <footer className="mt-12 border-t border-slate-200/70 pt-5 text-center text-xs text-slate-400">
            PaperTrail · Document operations workspace
          </footer>
        </main>
      </div>
    </div>
  );
}
