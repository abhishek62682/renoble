import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, type LucideIcon } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { getSummary, listProjects } from "@/config/api/agency.api";
import { cn } from "@/lib/utils";
import { formatDate, formatINR, nameOf, PAYMENT_TYPE_LABEL, PROJECT_STATUS_LABEL, type Payment, type Project, type ProjectStatus } from "@/types/agency";

const card = "rounded-2xl border bg-card";
const initials = (s: string) => s.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2) || "?";
const TINTS = ["bg-amber-100 text-amber-800", "bg-sky-100 text-sky-800", "bg-emerald-100 text-emerald-800", "bg-violet-100 text-violet-800", "bg-rose-100 text-rose-800"];
const tintOf = (s: string) => TINTS[[...s].reduce((n, c) => n + c.charCodeAt(0), 0) % TINTS.length];

function Avatar({ name, size = "h-11 w-11" }: { name: string; size?: string }) {
  return <span className={cn("flex shrink-0 items-center justify-center rounded-full text-sm font-semibold", size, tintOf(name))}>{initials(name)}</span>;
}

function Pill({ dot, label, tone }: { dot: string; label: string; tone: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[13px] font-medium", tone)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", dot)} />{label}
    </span>
  );
}

/* ── Earnings over time ─────────────────────────────────────────────────── */
const compactINR = (n: number) =>
  n >= 1e7 ? `₹${+(n / 1e7).toFixed(1)}Cr` : n >= 1e5 ? `₹${+(n / 1e5).toFixed(1)}L` : n >= 1e3 ? `₹${+(n / 1e3).toFixed(1)}k` : `₹${n}`;

export function EarningsCard() {
  const [months, setMonths] = useState<6 | 12>(12);
  const { data, isLoading } = useQuery({ queryKey: ["summary", months], queryFn: () => getSummary(months) });
  const rows = data?.monthlyReceived ?? [];
  const max = Math.max(...rows.map((r) => r.total), 1);
  const total = rows.reduce((s, r) => s + r.total, 0);

  return (
    <div className={cn(card, "flex flex-col overflow-hidden")}>
      <div className="flex items-center justify-between gap-3 border-b px-6 py-4">
        <h2 className="text-[17px] font-semibold">Earnings over time</h2>
        <Select value={String(months)} onValueChange={(v) => setMonths(Number(v) as 6 | 12)}>
          <SelectTrigger className="h-10 w-[140px] rounded-full px-4 text-[14px] shadow-none"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="6">6 months</SelectItem>
            <SelectItem value="12">12 months</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-1 flex-col px-6 pt-4 pb-5">
        <div className="flex items-center justify-between text-[14px]">
          <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#2f6fe0]" />Received</span>
          <span className="font-semibold tabular-nums">{formatINR(total)}</span>
        </div>
        {isLoading ? <Skeleton className="mt-6 h-64" /> : (
          <>
            <div className="relative mt-6 flex h-64 items-end gap-2 sm:gap-3">
              {/* dashed guide lines */}
              {[0.25, 0.5, 0.75].map((f) => (
                <div key={f} className="pointer-events-none absolute right-0 left-0 border-t border-dashed border-border" style={{ bottom: `${f * 100}%` }} />
              ))}
              {rows.map((r) => (
                <div key={r.month} className="group relative flex h-full flex-1 items-end">
                  <div
                    className="w-full rounded-t-[3px] border-t-2 border-[#2f6fe0] bg-gradient-to-b from-[#cfe0fb] to-[#cfe0fb]/0 transition-opacity group-hover:from-[#b9d1f8]"
                    style={{ height: `${Math.max((r.total / max) * 100, r.total > 0 ? 3 : 0.5)}%` }}
                  />
                  <span className="pointer-events-none absolute -top-1 left-1/2 z-10 -translate-x-1/2 -translate-y-full rounded-md bg-foreground px-2 py-1 text-xs whitespace-nowrap text-background opacity-0 transition-opacity group-hover:opacity-100">
                    {compactINR(r.total)}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex gap-2 border-t pt-3 sm:gap-3">
              {rows.map((r) => (
                <span key={r.month} className="flex-1 text-center text-[13px] text-muted-foreground">
                  {new Date(`${r.month}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short" })}
                </span>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ── Quick actions ──────────────────────────────────────────────────────── */
export function QuickActions({ items }: { items: { label: string; to: string; icon: LucideIcon }[] }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      {items.map((a) => (
        <Link key={a.label} to={a.to} className={cn(card, "flex min-h-[132px] flex-col justify-between p-5 transition-colors hover:border-ring")}>
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#f1ede8]"><a.icon className="h-[18px] w-[18px]" strokeWidth={1.75} /></span>
          <span className="text-[15px]">{a.label}</span>
        </Link>
      ))}
    </div>
  );
}

/* ── Projects grouped by status ─────────────────────────────────────────── */
const GROUPS: { status: ProjectStatus; head: string; bar: string }[] = [
  { status: "ongoing", head: "bg-[#f2f5f8]", bar: "bg-amber-400" },
  { status: "awaiting_payment", head: "bg-[#fdf8ec]", bar: "bg-orange-400" },
  { status: "awaiting_approval", head: "bg-[#f5f2fb]", bar: "bg-violet-400" },
  { status: "on_hold", head: "bg-[#f4f3f1]", bar: "bg-stone-400" },
];
const COLS = "grid grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_minmax(0,1.2fr)_minmax(0,1fr)] items-center gap-4";

function TypePill({ p }: { p: Project }) {
  if (p.pricingType === "one_time") return <Pill dot="bg-emerald-500" label="One-time" tone="border-emerald-300 bg-emerald-50/60" />;
  if (p.subscription?.stoppedAt) return <Pill dot="bg-stone-400" label="Stopped" tone="border-stone-300 bg-stone-50" />;
  return <Pill dot="bg-sky-500" label="Subscription" tone="border-sky-300 bg-sky-50/60" />;
}

export function ProjectsBoard() {
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({ queryKey: ["projects", "dashboard-board"], queryFn: () => listProjects({ limit: 100 }) });
  const [open, setOpen] = useState<Record<string, boolean>>({}); // every group starts open
  const projects = data?.data ?? [];
  const today = new Date().setHours(0, 0, 0, 0);

  if (isLoading) return <Skeleton className="h-full min-h-80 rounded-2xl" />;
  const groups = GROUPS.map((g) => ({ ...g, items: projects.filter((p) => p.status === g.status) })).filter((g) => g.items.length > 0);

  return (
    <div className={cn(card, "h-full overflow-hidden")}>
      <div className="flex items-center justify-between px-6 py-5">
        <h2 className="text-[17px] font-semibold">Projects</h2>
        <Link to="/dashboard/projects" className="text-sm font-medium hover:underline">See all</Link>
      </div>
      {groups.length === 0 && <p className="border-t px-6 py-8 text-sm text-muted-foreground">No open projects.</p>}
      {groups.map((g) => {
        const isOpen = open[g.status] ?? true;
        return (
          <div key={g.status} className="border-t">
            <button type="button" onClick={() => setOpen((o) => ({ ...o, [g.status]: !isOpen }))} className={cn("flex w-full items-center gap-3 px-6 py-4 text-left", g.head)}>
              {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              <span className="text-[16px] font-semibold">{PROJECT_STATUS_LABEL[g.status]}</span>
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full border bg-card px-1.5 text-xs font-medium">{g.items.length}</span>
            </button>
            {isOpen && (
              <div className="overflow-x-auto">
                <div className="min-w-[560px]">
                  <div className={cn(COLS, "border-y bg-card px-6 py-3 text-[14px] text-foreground/80")}>
                    <span>Name</span><span>Client</span><span>Type</span><span>Deadline</span>
                  </div>
                  {g.items.map((p) => {
                    const late = p.deadline && new Date(p.deadline).getTime() < today;
                    const client = p.businessName || p.client?.name || "—";
                    return (
                      <button
                        key={p._id}
                        type="button"
                        onClick={() => navigate(`/dashboard/projects/${p._id}`)}
                        className={cn(COLS, "relative w-full border-b bg-card px-6 py-3.5 text-left text-[15px] last:border-b-0 hover:bg-accent/40")}
                      >
                        <span className={cn("absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full", g.bar)} />
                        <span className="truncate font-medium">{p.name}</span>
                        <span className="flex min-w-0 items-center gap-2"><Avatar name={client} size="h-7 w-7 text-[11px]" /><span className="truncate text-muted-foreground">{client}</span></span>
                        <span><TypePill p={p} /></span>
                        <span className={cn("tabular-nums text-muted-foreground", late && "text-red-600")}>{p.deadline ? formatDate(p.deadline) : "—"}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ── Recent payments ────────────────────────────────────────────────────── */
export function RecentPayments({ payments }: { payments: Payment[] }) {
  return (
    <div className={cn(card, "px-6 py-5")}>
      <h2 className="border-b pb-4 text-[17px] font-semibold">Recent payments</h2>
      {payments.length === 0 ? <p className="pt-4 text-sm text-muted-foreground">No confirmed payments yet.</p> : (
        <ul className="divide-y">
          {payments.map((p) => {
            const name = nameOf(p.client as { name: string });
            return (
              <li key={p._id} className="flex items-center gap-3 py-3.5 text-sm">
                <Avatar name={name} size="h-9 w-9" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{name}</span>
                  <span className="block text-xs text-muted-foreground">{PAYMENT_TYPE_LABEL[p.type]} · {formatDate(p.receivedDate)}</span>
                </span>
                <span className="font-semibold tabular-nums text-emerald-600">+ {formatINR(p.amount)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
