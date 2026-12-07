import { NavLink, useLocation } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import type { Profile } from "@/config/api/profile.api";
import { useProfileStore } from "@/config/store/profile";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

type Role = Profile["role"];
export type NavItem = { title: string; url: string; icon?: LucideIcon; roles: readonly Role[] };
export type NavSection = { label?: string; items: NavItem[] };

export function NavMain({ sections }: { sections: NavSection[] }) {
  const { pathname } = useLocation();
  const role = useProfileStore((s) => s.profile?.role);
  if (!role) return null;

  return (
    <>
      {sections.map((section, i) => {
        // a section whose links are all hidden for this role is not shown, label included
        const items = section.items.filter((item) => item.roles.includes(role));
        if (items.length === 0) return null;
        return (
          <SidebarGroup key={section.label ?? i} className="px-3 py-1">
            {section.label && (
              <SidebarGroupLabel className="h-7 px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                {section.label}
              </SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {items.map((item) => {
                  const isActive = pathname === item.url || pathname.startsWith(item.url + "/");
                  return (
                    <SidebarMenuItem key={item.title} className="relative">
                      {isActive && <span className="absolute top-1.5 bottom-1.5 -left-3 w-[3px] rounded-r-full bg-foreground" />}
                      <SidebarMenuButton
                        asChild
                        tooltip={item.title}
                        isActive={isActive}
                        className="h-10 rounded-xl px-3 text-[15px] text-foreground/80 hover:bg-sidebar-accent/70 data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-foreground"
                      >
                        <NavLink className="flex gap-3" to={item.url}>
                          {item.icon && <item.icon className="h-[18px]! w-[18px]!" strokeWidth={1.75} />}
                          <span>{item.title}</span>
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        );
      })}
    </>
  );
}
