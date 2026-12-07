import { AppSidebar } from "@/components/app-sidebar";
import { SessionGate } from "@/components/SessionGate";
import { SiteHeader } from "@/components/site-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Outlet } from "react-router-dom";
import "../theme.css";

export default function DashboardLayout() {
  return (
    <SessionGate>
      <SidebarProvider
        style={
          {
            "--sidebar-width": "calc(var(--spacing) * 68)",
            "--header-height": "calc(var(--spacing) * 26)",
          } as React.CSSProperties
        }
      >
        <AppSidebar variant="floating" className="p-3 pr-0" />
        <SidebarInset className="bg-background">
          <SiteHeader />
          <div className="flex flex-1 flex-col">
            <div className="@container/main flex flex-1 flex-col gap-2 p-4 pt-2 lg:px-8 lg:pb-8">
              <Outlet />
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </SessionGate>
  );
}
