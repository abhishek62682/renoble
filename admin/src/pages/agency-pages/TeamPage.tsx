import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CirclePlus, LoaderCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useProfileStore } from "@/config/store/profile";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { addMember, changeMemberRole, listTeam, removeMember } from "@/config/api/agency.api";
import { ConfirmDialog, Field, PageHeader, errMsg } from "@/components/agency/common";
import type { TeamMember } from "@/types/agency";

const ROLE_LABEL: Record<TeamMember["role"], string> = { OWNER: "Owner", DESIGNER: "Team member" };

/** Your team: each member signs in with their own email and sees only the tasks given to them. */
export default function TeamPage() {
  const qc = useQueryClient();
  const team = useQuery({ queryKey: ["team"], queryFn: listTeam });
  const [open, setOpen] = useState(false);
  const [toRemove, setToRemove] = useState<TeamMember | null>(null);
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [roleChange, setRoleChange] = useState<{ member: TeamMember; role: TeamMember["role"] } | null>(null);
  const myId = useProfileStore((s) => s.profile?.id);
  const refresh = () => { for (const k of ["team", "tasks"]) qc.invalidateQueries({ queryKey: [k] }); };

  const add = useMutation({
    mutationFn: () => addMember(form),
    onSuccess: () => { refresh(); toast.success("Member added"); setOpen(false); setForm({ username: "", email: "", password: "" }); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const changeRole = useMutation({
    mutationFn: (c: { member: TeamMember; role: TeamMember["role"] }) => changeMemberRole(c.member._id, c.role),
    onSuccess: () => { refresh(); toast.success("Role updated"); },
    onError: (e) => toast.error(errMsg(e)),
    onSettled: () => setRoleChange(null),
  });
  const remove = useMutation({
    mutationFn: (id: string) => removeMember(id),
    onSuccess: () => { refresh(); toast.success("Member removed"); setToRemove(null); },
    onError: (e) => { toast.error(errMsg(e)); setToRemove(null); },
  });

  return (
    <div className="space-y-4">
      <PageHeader
        title="Team"
        description="People you can assign tasks to."
        actions={<Button onClick={() => setOpen(true)}><CirclePlus className="h-4 w-4" /> Add member</Button>}
      />

      {team.isLoading ? <Skeleton className="h-40 w-full" /> : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Role</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
            <TableBody>
              {(team.data ?? []).map((m) => (
                <TableRow key={m._id}>
                  <TableCell className="font-medium">{m.username}</TableCell>
                  <TableCell className="text-muted-foreground">{m.email}</TableCell>
                  <TableCell>
                    {m._id === myId ? (
                      <span>{ROLE_LABEL[m.role]} <span className="text-muted-foreground">(you)</span></span>
                    ) : (
                      <Select value={m.role} onValueChange={(v) => setRoleChange({ member: m, role: v as TeamMember["role"] })}>
                        <SelectTrigger className="w-40" aria-label={`Role of ${m.username}`}><SelectValue /></SelectTrigger>
                        <SelectContent>{Object.entries(ROLE_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
                      </Select>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {m.role !== "OWNER" && <Button size="icon" variant="ghost" aria-label="Remove" onClick={() => setToRemove(m)}><Trash2 className="h-4 w-4 text-muted-foreground" /></Button>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add team member</DialogTitle>
            <DialogDescription>They sign in with this email and password, and see only their own tasks and projects (no prices).</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
            <Field label="Name" required><Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></Field>
            <Field label="Email" required><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label="Password" required hint="At least 8 characters. Share it with them yourself."><Input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={add.isPending}>{add.isPending && <LoaderCircle className="h-4 w-4 animate-spin" />} Add</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!roleChange} onOpenChange={(o) => !o && setRoleChange(null)} pending={changeRole.isPending} confirmLabel="Change role"
        title={`Make ${roleChange?.member.username} ${roleChange?.role === "OWNER" ? "an owner" : "a team member"}?`}
        description={roleChange?.role === "OWNER"
          ? "They get full access: money, clients, documents, settings, team and sessions. They can also change your role or log you out."
          : "They only see projects without prices, and their own tasks."}
        onConfirm={() => roleChange && changeRole.mutate(roleChange)}
      />

      <ConfirmDialog
        open={!!toRemove} onOpenChange={(o) => !o && setToRemove(null)} pending={remove.isPending} confirmLabel="Remove"
        title={`Remove ${toRemove?.username}?`}
        description="They can no longer sign in. Their tasks stay, unassigned."
        onConfirm={() => toRemove && remove.mutate(toRemove._id)}
      />
    </div>
  );
}
