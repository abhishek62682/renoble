import { Landmark, ListChecks, CircleDollarSign, FolderOpen, LayoutDashboard, Target, Users, Receipt, ReceiptText, UsersRound, FileSignature, MonitorSmartphone, Settings } from "lucide-react";
import type { NavSection } from "@/components/nav-main";
import { ROLE_GROUPS } from "@/config/roles";

/** Sidebar links, also searched from the top bar. */
export const sections: NavSection[] = [
  {
    items: [
      { title: "Dashboard",  url: "/dashboard/home",       icon: LayoutDashboard,   roles: ROLE_GROUPS.ALL },
      { title: "Leads",      url: "/dashboard/leads",      icon: Target,            roles: ROLE_GROUPS.OWNER },
      { title: "Clients",    url: "/dashboard/clients",    icon: UsersRound,        roles: ROLE_GROUPS.OWNER },
      { title: "Projects",   url: "/dashboard/projects",   icon: FolderOpen,      roles: ROLE_GROUPS.ALL },
      { title: "Tasks",      url: "/dashboard/tasks",      icon: ListChecks,        roles: ROLE_GROUPS.ALL },
    ],
  },
  {
    label: "Tools",
    items: [
      { title: "Payments",   url: "/dashboard/payments",   icon: CircleDollarSign,            roles: ROLE_GROUPS.OWNER },
      { title: "Quotations", url: "/dashboard/quotations", icon: FileSignature,     roles: ROLE_GROUPS.OWNER },
      { title: "Invoices",   url: "/dashboard/invoices",   icon: ReceiptText,          roles: ROLE_GROUPS.OWNER },
      { title: "Receipts",   url: "/dashboard/receipts",   icon: Receipt,       roles: ROLE_GROUPS.OWNER },
      { title: "Bank accounts", url: "/dashboard/bank-accounts", icon: Landmark, roles: ROLE_GROUPS.OWNER },
    ],
  },
  {
    label: "Administration",
    items: [
      { title: "Team",       url: "/dashboard/team",       icon: Users,             roles: ROLE_GROUPS.OWNER },
      { title: "Sessions",   url: "/dashboard/sessions",   icon: MonitorSmartphone, roles: ROLE_GROUPS.OWNER },
      { title: "Settings",   url: "/dashboard/settings",   icon: Settings,          roles: ROLE_GROUPS.OWNER },
    ],
  },
];
