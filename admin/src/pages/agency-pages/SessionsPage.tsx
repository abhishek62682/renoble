import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, Monitor, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { endDeviceSession, endOtherSessions, listSessions } from "@/config/api/agency.api";
import { ConfirmDialog, EmptyState, PageHeader, StatusBadge, errMsg } from "@/components/agency/common";
import { formatDate, type DeviceSession } from "@/types/agency";

/** Turns a browser's user-agent text into something readable, e.g. "Chrome on macOS". */
const describe = (ua: string) => {
  const find = (list: [RegExp, string][], fallback: string) => list.find(([re]) => re.test(ua))?.[1] ?? fallback;
  const browser = find([[/Edg/, "Edge"], [/OPR|Opera/, "Opera"], [/SamsungBrowser/, "Samsung Internet"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]], "Unknown browser");
  const os = find([[/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Windows/, "Windows"], [/Mac OS X|Macintosh/, "macOS"], [/Linux/, "Linux"]], "unknown device");
  return { label: `${browser} on ${os}`, mobile: /iPhone|Android|Mobile/.test(ua) };
};

const lastActive = (iso: string) => {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 2) return "Active now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} hr ago`;
  return formatDate(iso);
};

/** Every device signed in to the admin panel. The owner can sign any of them out. */
export default function SessionsPage() {
  const qc = useQueryClient();
  const sessions = useQuery({ queryKey: ["sessions"], queryFn: listSessions, refetchInterval: 30 * 1000, refetchOnWindowFocus: "always" });
  const [ending, setEnding] = useState<DeviceSession | "others" | null>(null);

  const end = useMutation({
    mutationFn: (target: DeviceSession | "others") => (target === "others" ? endOtherSessions() : endDeviceSession(target._id)),
    onSuccess: (_, target) => toast.success(target === "others" ? "Other devices signed out" : "Device signed out"),
    onError: (e) => toast.error(errMsg(e)),
    onSettled: () => { setEnding(null); qc.invalidateQueries({ queryKey: ["sessions"] }); },
  });

  const rows = sessions.data ?? [];
  const others = rows.filter((s) => !s.current).length;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Sessions"
        description="Devices signed in to this admin panel."
        actions={others > 0 && <Button variant="outline" className="text-red-600 hover:text-red-700" onClick={() => setEnding("others")}><LogOut className="h-4 w-4" /> Log out all other devices</Button>}
      />

      {sessions.isLoading ? <Skeleton className="h-40 w-full" /> : sessions.isError ? (
        <EmptyState text="Sessions could not be loaded." action={<Button size="sm" onClick={() => sessions.refetch()}>Retry</Button>} />
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader><TableRow><TableHead>Person</TableHead><TableHead>Device</TableHead><TableHead>IP address</TableHead><TableHead>Signed in</TableHead><TableHead>Last active</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((s) => {
                const device = describe(s.userAgent);
                const Icon = device.mobile ? Smartphone : Monitor;
                return (
                  <TableRow key={s._id}>
                    <TableCell><div className="font-medium">{s.user.username}</div><div className="text-xs text-muted-foreground">{s.user.email}</div></TableCell>
                    <TableCell><span className="flex items-center gap-2"><Icon className="h-4 w-4 text-muted-foreground" /> {device.label}</span></TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">{s.ip || "—"}</TableCell>
                    <TableCell>{formatDate(s.createdAt)}</TableCell>
                    <TableCell>{lastActive(s.lastSeenAt)}</TableCell>
                    <TableCell className="text-right">
                      {s.current
                        ? <StatusBadge value="received" label="This device" />
                        : <Button size="sm" variant="outline" onClick={() => setEnding(s)}><LogOut className="h-4 w-4" /> Log out</Button>}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <ConfirmDialog
        open={!!ending} onOpenChange={(o) => !o && setEnding(null)} pending={end.isPending} confirmLabel="Log out"
        title={ending === "others" ? "Log out all other devices?" : `Log out ${ending?.user.username ?? "this"}'s device?`}
        description="They are sent to the login page. They can sign in again if they know the password; to block someone, remove them from Team."
        onConfirm={() => ending && end.mutate(ending)}
      />
    </div>
  );
}
