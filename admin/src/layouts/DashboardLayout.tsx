import { AppSidebar } from "@/components/app-sidebar";
import { SessionGate } from "@/components/SessionGate";
import { SiteHeader } from "@/components/site-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Outlet, useLocation } from "react-router-dom";
import "../theme.css";
import { getPageTitle } from "@/Utils/constant";

export default function DashboardLayout() {
  const location = useLocation();
  const title = getPageTitle(location.pathname);

  return (
    <SessionGate>
      <SidebarProvider
        style={
          {
            "--sidebar-width": "calc(var(--spacing) * 72)",
            "--header-height": "calc(var(--spacing) * 12)",
          } as React.CSSProperties
        }
      >
        <AppSidebar variant="inset" />
        <SidebarInset>
          <SiteHeader title={title} />
          <div className="flex flex-1 flex-col">
            <div className="@container/main flex flex-1 flex-col gap-2 p-2 lg:p-6">
              <Outlet />
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </SessionGate>
  );
}
