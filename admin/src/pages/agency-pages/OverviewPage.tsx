import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, CheckSquare, Clock, FilePlus2, FolderKanban, FolderPlus, Hourglass, ListTodo, Send, UserPlus, Wallet } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { getDashboard } from "@/config/api/agency.api";
import { MetricCard } from "@/components/agency/common";
import { EarningsCard, ProjectsBoard, QuickActions, RecentPayments } from "@/components/agency/DashboardWidgets";
import { useProfileStore } from "@/config/store/profile";
import { formatINR } from "@/types/agency";

const OWNER_ACTIONS = [
  { label: "Send an invoice", to: "/dashboard/invoices/create", icon: FilePlus2 },
  { label: "Draft a quotation", to: "/dashboard/quotations/create", icon: Send },
  { label: "Create a project", to: "/dashboard/projects/create", icon: FolderPlus },
  { label: "Add a lead", to: "/dashboard/leads", icon: UserPlus },
  { label: "Record a payment", to: "/dashboard/payments", icon: Wallet },
  { label: "Add a task", to: "/dashboard/tasks", icon: CheckSquare },
];
const DESIGNER_ACTIONS = [
  { label: "My tasks", to: "/dashboard/tasks", icon: CheckSquare },
  { label: "Projects", to: "/dashboard/projects", icon: FolderKanban },
];

export default function OverviewPage() {
  const profile = useProfileStore((s) => s.profile);
  const isOwner = profile?.role === "OWNER";
  const { data: d, isLoading } = useQuery({ queryKey: ["dashboard"], queryFn: getDashboard });
  if (isLoading || !d) {
    return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}</div>;
  }

  const tiles = isOwner
    ? [
        { label: "Active projects", value: d.active, icon: FolderKanban },
        { label: "Waiting for approval", value: d.awaitingApproval, icon: Clock },
        { label: "Payments received", value: formatINR(d.receivedAmount), icon: Wallet },
        { label: "Payments pending", value: formatINR(d.pendingAmount), icon: Hourglass },
      ]
    : [
        { label: "Active projects", value: d.active, icon: FolderKanban },
        { label: "Waiting for approval", value: d.awaitingApproval, icon: Clock },
        { label: "Completed", value: d.completed, icon: CheckCircle2 },
        { label: "My pending tasks", value: d.pendingTasks, icon: ListTodo },
      ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => <MetricCard key={t.label} {...t} />)}
      </div>

      {isOwner ? (
        <>
          <div className="grid gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2"><EarningsCard /></div>
            <QuickActions items={OWNER_ACTIONS} />
          </div>
          <div className="grid gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2"><ProjectsBoard /></div>
            <RecentPayments payments={d.recentPayments ?? []} />
          </div>
        </>
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2"><ProjectsBoard /></div>
          <QuickActions items={DESIGNER_ACTIONS} />
        </div>
      )}
    </div>
  );
}
