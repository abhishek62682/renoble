import * as React from "react"
import { Link, useNavigate } from "react-router-dom"
import { ArrowLeft, LogOut } from "lucide-react"

import { NavMain } from "@/components/nav-main"
import { sections } from "@/config/nav"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar"
import { LogoMark } from "@/components/LogoMark";
import { logoutUser } from "@/config/api/auth.api";
import { endSession } from "@/config/session";

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { toggleSidebar } = useSidebar();
  const navigate = useNavigate();
  const signOut = async () => {
    // end the session on the server too; sign out here even if it can't be reached
    await logoutUser().catch(() => {});
    endSession();
    navigate("/auth/login");
  };
  const [main, ...rest] = sections;
  const admin = rest.at(-1)!;
  const middle = rest.slice(0, -1);

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader className="flex-row items-center justify-between px-5 pt-7 pb-9">
        <Link to="/dashboard/home" className="flex items-center gap-2.5">
          <LogoMark size={30} />
          <span className="text-[20px] font-semibold tracking-tight">Renoble</span>
        </Link>
        <button type="button" onClick={toggleSidebar} aria-label="Hide sidebar" className="flex h-6 w-6 items-center justify-center rounded-full border border-foreground/40 text-foreground/70 hover:bg-sidebar-accent">
          <ArrowLeft className="h-3 w-3" strokeWidth={2} />
        </button>
      </SidebarHeader>
      <SidebarContent className="gap-0">
        <NavMain sections={[main]} />
        <SidebarSeparator className="mx-5 my-4" />
        <NavMain sections={middle} />
        <div className="pt-3 pb-3">
          <NavMain sections={[admin]} />
        </div>
      </SidebarContent>
      <SidebarFooter className="px-3 pb-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={signOut} tooltip="Sign out" className="h-10 rounded-xl px-3 text-[15px] text-foreground/80 hover:bg-sidebar-accent/70">
              <LogOut className="h-[18px]! w-[18px]!" strokeWidth={1.75} />
              <span>Sign out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
