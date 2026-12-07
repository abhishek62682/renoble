import { useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CircleDollarSign, FolderOpen, ListChecks, LogOut, ReceiptText, Search, Settings, type LucideIcon } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { logoutUser } from "@/config/api/auth.api";
import { endSession } from "@/config/session";
import { SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useNow } from "@/hooks/use-now";
import { useProfileStore } from "@/config/store/profile";
import { listProjects } from "@/config/api/agency.api";
import { sections } from "@/config/nav";
import { cn } from "@/lib/utils";

const PROMPTS = [
  "What's on your mind today?", // Sunday
  "New week. What will you move forward first?",
  "What's the one thing to finish today?",
  "Halfway there. What needs your focus?",
  "What can you close today?",
  "What do you want wrapped up before the weekend?",
  "What's on your mind today?",
];
const greeting = (hour: number) =>
  hour < 5 ? "Working late" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

function ProfileMenu() {
  const navigate = useNavigate();
  const profile = useProfileStore((s) => s.profile);
  if (!profile) return null;
  const logout = async () => {
    await logoutUser().catch(() => {});
    endSession();
    navigate("/auth/login");
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label="Your profile" className="flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-full bg-[#e6e4e1] transition-colors hover:bg-[#dcd9d5]">
          <img src={profile.profileImage || "/renoble-icon.png"} alt={profile.username} className="h-11 w-11 rounded-full bg-card object-cover" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="min-w-60 rounded-xl">
        <DropdownMenuLabel className="font-normal">
          <div className="text-sm font-medium">{profile.username}</div>
          <div className="truncate text-xs text-muted-foreground">{profile.email}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {profile.role === "OWNER" && (
          <DropdownMenuItem asChild><Link to="/dashboard/settings"><Settings /> Settings</Link></DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={logout}><LogOut /> Log out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

type Hit = { key: string; label: string; sub: string; to: string; icon: LucideIcon };

/** Finds pages and projects; Enter or a click opens the match. */
function SearchBox() {
  const navigate = useNavigate();
  const role = useProfileStore((s) => s.profile?.role);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const q = text.trim().toLowerCase();

  const { data: projects } = useQuery({
    queryKey: ["projects", "search-all"],
    queryFn: () => listProjects({ limit: 100 }),
    enabled: q.length > 0,
    staleTime: 60_000,
  });

  const hits = useMemo<Hit[]>(() => {
    if (!q || !role) return [];
    const pages = sections.flatMap((s) => s.items)
      .filter((i) => i.roles.includes(role) && i.title.toLowerCase().includes(q))
      .map((i) => ({ key: i.url, label: i.title, sub: "Page", to: i.url, icon: i.icon ?? FolderOpen }));
    const found = (projects?.data ?? [])
      .filter((p) => [p.name, p.businessName, p.client?.name].some((v) => v?.toLowerCase().includes(q)))
      .slice(0, 6)
      .map((p) => ({ key: p._id, label: p.name, sub: p.businessName || p.client?.name || "Project", to: `/dashboard/projects/${p._id}`, icon: FolderOpen }));
    return [...pages, ...found];
  }, [q, role, projects]);

  const go = (h?: Hit) => {
    if (!h) return;
    navigate(h.to);
    setText("");
    setOpen(false);
    inputRef.current?.blur();
  };

  return (
    <div className="relative w-full max-w-[360px]">
      <Search className="pointer-events-none absolute top-1/2 left-4 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
      <input
        ref={inputRef}
        value={text}
        placeholder="Search"
        onChange={(e) => { setText(e.target.value); setActive(0); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === "Enter") go(hits[active]);
          if (e.key === "Escape") inputRef.current?.blur();
        }}
        className="h-12 w-full rounded-full border bg-card/70 pr-4 pl-11 text-[15px] outline-none placeholder:text-muted-foreground focus:border-ring"
      />
      {open && q && (
        <div className="absolute top-14 right-0 left-0 z-50 overflow-hidden rounded-2xl border bg-popover p-1.5 shadow-lg">
          {hits.length === 0 ? (
            <p className="px-3 py-3 text-sm text-muted-foreground">No matches.</p>
          ) : hits.map((h, i) => (
            <button
              key={h.key}
              type="button"
              onMouseDown={(e) => { e.preventDefault(); go(h); }}
              onMouseEnter={() => setActive(i)}
              className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm", i === active && "bg-accent")}
            >
              <h.icon className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
              <span className="min-w-0 flex-1 truncate font-medium">{h.label}</span>
              <span className="truncate text-xs text-muted-foreground">{h.sub}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function IconLink({ to, label, icon: Icon }: { to: string; label: string; icon: LucideIcon }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link to={to} aria-label={label} className="flex h-11 w-11 items-center justify-center rounded-full text-foreground transition-colors hover:bg-card">
          <Icon className="h-6 w-6" strokeWidth={1.5} />
        </Link>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function SiteHeader() {
  const now = useNow();
  const profile = useProfileStore((s) => s.profile);
  const isOwner = profile?.role === "OWNER";
  const { state } = useSidebar();

  const links = isOwner
    ? [{ to: "/dashboard/projects", label: "Projects", icon: FolderOpen }, { to: "/dashboard/invoices", label: "Invoices", icon: ReceiptText }, { to: "/dashboard/payments", label: "Payments", icon: CircleDollarSign }]
    : [{ to: "/dashboard/projects", label: "Projects", icon: FolderOpen }, { to: "/dashboard/tasks", label: "Tasks", icon: ListChecks }];

  return (
    <header className="flex h-(--header-height) shrink-0 items-center gap-6 px-4 lg:px-8">
      {/* brings the sidebar back once it is hidden (always shown on phones) */}
      <SidebarTrigger className={cn("-ml-1", state === "expanded" && "md:hidden")} />

      {/* left: the same greeting on every page, so the top bar never changes */}
      <div className="min-w-0 flex-1 xl:flex-none xl:shrink-0">
        <h1 className="truncate text-[22px] font-semibold tracking-tight">
          {greeting(now.getHours())}{profile?.username ? `, ${profile.username}` : ""}
        </h1>
        <p className="mt-0.5 truncate text-[15px] text-muted-foreground">{PROMPTS[now.getDay()]}</p>
      </div>

      {/* middle: search */}
      <div className="hidden min-w-[220px] flex-1 justify-center xl:flex">
        <SearchBox />
      </div>

      {/* right: quick links, profile */}
      <div className="flex flex-none items-center justify-end gap-5">
        <div className="hidden items-center gap-2 lg:flex">
          {links.map((l) => <IconLink key={l.to} {...l} />)}
        </div>
        <ProfileMenu />
      </div>
    </header>
  );
}
