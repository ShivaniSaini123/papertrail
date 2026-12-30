// Shared UI primitives: design tokens, inline icons, avatars, badges, cards, and empty states.
// Kept free of React hooks so these work in both Server and Client Components.

import type { ReactNode } from "react";
import type { Priority } from "@/lib/dates";

// ---------- Style tokens ----------

export const cardClass =
  "rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04),0_1px_2px_rgba(15,23,42,0.02)]";

export const inputClass =
  "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15";

export const thClass =
  "whitespace-nowrap px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500";

export const tdClass = "whitespace-nowrap px-5 py-4";

// ---------- Icons (inline SVG, zero external dependencies) ----------

const iconPaths = {
  orders: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M9 8h6M9 12h6M9 16h4" />
    </>
  ),
  activity: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  queue: (
    <>
      <path d="M4 6h16M4 12h11M4 18h6" />
      <path d="m17 15 3 3-3 3" />
    </>
  ),
  external: <path d="M7 17 17 7M9 7h8v8" />,
  calendar: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M9 3v4M15 3v4" />
    </>
  ),
  alert: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v5M12 16h.01" />
    </>
  ),
  check: <path d="m5 13 4 4L19 7" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  inbox: (
    <>
      <path d="M4 13h4l2 3h4l2-3h4" />
      <path d="M5 5h14l1 8v6H4v-6l1-8Z" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </>
  ),
  pause: (
    <>
      <rect x="6" y="5" width="4" height="14" rx="1" />
      <rect x="14" y="5" width="4" height="14" rx="1" />
    </>
  ),
  play: <path d="M7 5.5v13l11-6.5-11-6.5Z" />,
  shield: <path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3Z" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  layers: (
    <>
      <path d="m12 3 9 4.5-9 4.5-9-4.5L12 3Z" />
      <path d="m3 12 9 4.5 9-4.5" />
      <path d="m3 16.5 9 4.5 9-4.5" />
    </>
  ),
  fileText: (
    <>
      <path d="M6 3h8l4 4v14H6V3Z" />
      <path d="M14 3v4h4M9 12h6M9 16h4" />
    </>
  ),
} as const;

export type IconName = keyof typeof iconPaths;

export function Icon({ name, className = "h-4 w-4" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {iconPaths[name]}
    </svg>
  );
}

// ---------- Brand ----------

export function Brand({
  subtitle,
  variant = "light",
}: {
  subtitle: string;
  variant?: "light" | "dark";
}) {
  const isDark = variant === "dark";

  return (
    <div className="flex items-center gap-3">
      <span
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl shadow-sm ${
          isDark
            ? "bg-indigo-500 text-white ring-1 ring-inset ring-indigo-300/30"
            : "bg-slate-900 text-white ring-1 ring-slate-900/10"
        }`}
      >
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4.5 w-4.5">
          <path
            d="M5 3.5h6.5L15 7v9.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-13Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M11 3.5V7.5h4"
            stroke={isDark ? "#e0e7ff" : "#818cf8"}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M7.5 11h5M7.5 14h3.5"
            stroke={isDark ? "#c7d2fe" : "#a5b4fc"}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <div className="leading-tight">
        <p className={`text-sm font-semibold tracking-tight ${isDark ? "text-white" : "text-slate-900"}`}>
          PaperTrail
        </p>
        <p className={`text-[11px] font-medium ${isDark ? "text-slate-400" : "text-slate-500"}`}>
          {subtitle}
        </p>
      </div>
    </div>
  );
}

// ---------- Initials Avatar (purely visual) ----------

const avatarTones = [
  "bg-indigo-50 text-indigo-700 ring-indigo-600/15",
  "bg-slate-100 text-slate-700 ring-slate-500/15",
  "bg-sky-50 text-sky-700 ring-sky-600/15",
  "bg-violet-50 text-violet-700 ring-violet-600/15",
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Avatar({ name, size = "sm" }: { name: string; size?: "xs" | "sm" }) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % avatarTones.length;
  }
  const sizeClass = size === "xs" ? "h-6 w-6 text-[10px]" : "h-7 w-7 text-[11px]";

  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full font-semibold ring-1 ring-inset ${sizeClass} ${avatarTones[hash]}`}
    >
      {getInitials(name)}
    </span>
  );
}

// ---------- Badges ----------

const badgeBase =
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset";

export const badgeTones = {
  red: "bg-red-50 text-red-700 ring-red-600/20",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/25",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  indigo: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  slate: "bg-slate-100 text-slate-600 ring-slate-500/15",
} as const;

const dotTones: Record<keyof typeof badgeTones, string> = {
  red: "bg-red-600",
  amber: "bg-amber-500",
  emerald: "bg-emerald-500",
  indigo: "bg-indigo-600",
  slate: "bg-slate-400",
};

export function Badge({
  tone,
  children,
  dot = false,
}: {
  tone: keyof typeof badgeTones;
  children: ReactNode;
  dot?: boolean;
}) {
  return (
    <span className={`${badgeBase} ${badgeTones[tone]}`}>
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dotTones[tone]}`} aria-hidden="true" />}
      {children}
    </span>
  );
}

const priorityStyles: Record<Priority, { tone: keyof typeof badgeTones; strong?: boolean }> = {
  Late: { tone: "red", strong: true },
  "At risk": { tone: "amber", strong: true },
  "On track": { tone: "emerald" },
  Delivered: { tone: "slate" },
};

// Rounded pill with status indicator so SLA health stands out clearly from workflow stage tags.
export function PriorityBadge({ priority }: { priority: Priority }) {
  const { tone, strong } = priorityStyles[priority];
  return (
    <span
      className={`${badgeBase} ${badgeTones[tone]} ${strong ? "font-semibold" : "font-medium"}`}
    >
      {priority === "Delivered" ? (
        <Icon name="check" className="h-3 w-3 text-slate-500" />
      ) : (
        <span className={`h-1.5 w-1.5 rounded-full ${dotTones[tone]}`} aria-hidden="true" />
      )}
      {priority}
    </span>
  );
}

// Workflow stage chip (rounded-md) so stage is visually distinct from priority pills.
export function StageBadge({ stage, label }: { stage: string; label: string }) {
  const tone =
    stage === "ON_HOLD"
      ? "bg-amber-50/90 text-amber-800 ring-amber-600/25"
      : stage === "DELIVERED"
        ? "bg-slate-100 text-slate-600 ring-slate-500/15"
        : "bg-slate-50 text-slate-700 ring-slate-300/70";

  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${tone}`}
    >
      {stage === "ON_HOLD" && <Icon name="pause" className="h-3 w-3 text-amber-600" />}
      {label}
    </span>
  );
}

// ---------- Layout helpers ----------

export function SectionHeader({
  title,
  description,
  icon,
  children,
}: {
  title: string;
  description?: string;
  icon?: IconName;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 sm:px-6">
      <div className="flex items-start gap-3">
        {icon && (
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100/90 text-slate-600 ring-1 ring-inset ring-slate-200/80">
            <Icon name={icon} className="h-4 w-4" />
          </span>
        )}
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-slate-900">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

export function EmptyState({
  icon = "inbox",
  title,
  description,
  children,
}: {
  icon?: IconName;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl border border-slate-200/80 bg-slate-50 text-slate-500 shadow-xs">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <p className="mt-4 text-sm font-semibold text-slate-900">{title}</p>
      <p className="mt-1 max-w-sm text-sm leading-relaxed text-slate-500">{description}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
