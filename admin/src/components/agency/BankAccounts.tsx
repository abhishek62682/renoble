import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { saveBankAccounts } from "@/config/api/agency.api";
import { ConfirmDialog, EmptyState, Field, PageHeader, RowActions, errMsg } from "@/components/agency/common";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UpiQr } from "@/components/documents/UpiQr";
import { blankBankAccount, type BankAccount, type BusinessSettings } from "@/types/agency";
import type { ApiAxiosError } from "@/types/error";

/** The bank accounts clients can pay into. Each has its own UPI QR code; invoices print the one chosen there. */
export function BankAccounts({ settings }: { settings: BusinessSettings }) {
  const qc = useQueryClient();
  const accounts = settings.bankAccounts ?? [];
  const [editing, setEditing] = useState<{ index: number; account: BankAccount } | null>(null);
  const [toRemove, setToRemove] = useState<number | null>(null);
  const [viewing, setViewing] = useState<BankAccount | null>(null);

  const save = useMutation({
    mutationFn: (list: BankAccount[]) => saveBankAccounts(list),
    onSuccess: (s) => {
      qc.setQueryData<BusinessSettings>(["settings"], (old) => (old ? { ...old, bankAccounts: s.bankAccounts } : s));
      toast.success("Bank accounts saved");
      setToRemove(null);
    },
    onError: (e: ApiAxiosError) => toast.error(errMsg(e)),
  });

  const add = () => setEditing({ index: -1, account: blankBankAccount(accounts.length === 0) });

  return (
    <div className="space-y-6">
      <PageHeader actions={<Button type="button" onClick={add}><Plus className="h-4 w-4" /> Add account</Button>} />
        {accounts.length === 0 ? (
          <EmptyState text="No bank accounts yet." action={<Button size="sm" onClick={add}>Add the first account</Button>} />
        ) : (
          <div className="overflow-x-auto rounded-2xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Account holder</TableHead>
                  <TableHead>Account number</TableHead>
                  <TableHead className="hidden xl:table-cell">IFSC</TableHead>
                  <TableHead className="hidden 2xl:table-cell">Branch</TableHead>
                  <TableHead>UPI ID</TableHead>
                  <TableHead>QR code</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accounts.map((a, i) => (
                  <TableRow key={a._id ?? i}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{a.label || a.accountName || "Bank account"}</span>
                        {a.isDefault && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">Default</span>}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{a.accountName || "—"}</TableCell>
                    <TableCell className="tabular-nums">{a.accountNumber || "—"}</TableCell>
                    <TableCell className="hidden text-muted-foreground xl:table-cell">{a.ifsc || "—"}</TableCell>
                    <TableCell className="hidden max-w-48 truncate text-muted-foreground 2xl:table-cell" title={a.branch}>{a.branch || "—"}</TableCell>
                    <TableCell className="text-muted-foreground">{a.upi || "—"}</TableCell>
                    <TableCell>
                      {a.upi ? (
                        <button type="button" aria-label="View QR code" className="rounded-md border bg-white p-1 hover:ring-2 hover:ring-primary/30" onClick={() => setViewing(a)}>
                          <UpiQr upi={a.upi} name={a.accountName} size={40} />
                        </button>
                      ) : "—"}
                    </TableCell>
                    <TableCell>
                      <RowActions actions={[
                        { label: "Edit", icon: Pencil, onClick: () => setEditing({ index: i, account: { ...a } }) },
                        { label: "Make default", icon: Star, hidden: a.isDefault, disabled: save.isPending, onClick: () => save.mutate(accounts.map((x, j) => ({ ...x, isDefault: j === i }))) },
                        { label: "Remove", icon: Trash2, danger: true, onClick: () => setToRemove(i) },
                      ]} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

      <BankAccountDialog accounts={accounts} editing={editing} onClose={() => setEditing(null)} />

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>{viewing?.label || viewing?.accountName}</DialogTitle></DialogHeader>
          {viewing?.upi && (
            <div className="flex flex-col items-center gap-2 pb-2">
              <UpiQr upi={viewing.upi} name={viewing.accountName} size={240} />
              <span className="text-sm text-muted-foreground">{viewing.upi}</span>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={toRemove !== null} onOpenChange={(o) => !o && setToRemove(null)} pending={save.isPending}
        title="Remove this bank account?"
        description="Invoices already made keep the details they were issued with."
        confirmLabel="Remove"
        onConfirm={() => toRemove !== null && save.mutate(accounts.filter((_, i) => i !== toRemove))}
      />
    </div>
  );
}

/** Add or edit one bank account. Saves the whole list; `onSaved` gets it back (a new account is last). */
export function BankAccountDialog({ accounts, editing: start, onClose, onSaved }: {
  accounts: BankAccount[];
  editing: { index: number; account: BankAccount } | null;
  onClose: () => void;
  onSaved?: (list: BankAccount[]) => void;
}) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(start);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // a new add/edit request starts from its own values
  const [shown, setShown] = useState(start);
  if (start !== shown) { setShown(start); setEditing(start); setErrors({}); }

  const save = useMutation({
    mutationFn: (list: BankAccount[]) => saveBankAccounts(list),
    onSuccess: (s) => {
      qc.setQueryData<BusinessSettings>(["settings"], (old) => (old ? { ...old, bankAccounts: s.bankAccounts } : s));
      toast.success("Bank account saved");
      onSaved?.(s.bankAccounts);
      onClose();
    },
    onError: (e: ApiAxiosError) => {
      const fe = e.response?.data?.fieldErrors;
      // field errors come back as accounts.<index>.<field>
      if (fe) setErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k.split(".").pop() ?? k, v[0]?.message ?? "Invalid"])));
      toast.error(errMsg(e));
    },
  });

  const submit = () => {
    if (!editing) return;
    const { index, account } = editing;
    let list = index < 0 ? [...accounts, account] : accounts.map((a, i) => (i === index ? account : a));
    const at = index < 0 ? list.length - 1 : index;
    if (account.isDefault) list = list.map((a, i) => ({ ...a, isDefault: i === at }));
    save.mutate(list);
  };
  const setField = (k: keyof BankAccount, v: string | boolean) => setEditing((e) => (e ? { ...e, account: { ...e.account, [k]: v } } : e));

  return (
      <Dialog open={!!editing} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader><DialogTitle>{editing && editing.index >= 0 ? "Edit bank account" : "Add bank account"}</DialogTitle></DialogHeader>
          {editing && (
            <form id="bank-account-form" className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); submit(); }}>
              <Field label="Name" className="sm:col-span-2" error={errors.label}>
                <Input value={editing.account.label} onChange={(e) => setField("label", e.target.value)} placeholder="Kotak current account" />
              </Field>
              <Field label="Account holder" className="sm:col-span-2" error={errors.accountName}>
                <Input value={editing.account.accountName} onChange={(e) => setField("accountName", e.target.value)} />
              </Field>
              <Field label="Account number" error={errors.accountNumber}>
                <Input inputMode="numeric" value={editing.account.accountNumber} onChange={(e) => setField("accountNumber", e.target.value.replace(/\s/g, ""))} />
              </Field>
              <Field label="IFSC code" error={errors.ifsc}>
                <Input value={editing.account.ifsc} onChange={(e) => setField("ifsc", e.target.value.toUpperCase())} />
              </Field>
              <Field label="Branch" className="sm:col-span-2" error={errors.branch}>
                <Input value={editing.account.branch} onChange={(e) => setField("branch", e.target.value)} />
              </Field>
              <Field label="UPI ID" className="sm:col-span-2" error={errors.upi}>
                <Input value={editing.account.upi} onChange={(e) => setField("upi", e.target.value.trim())} placeholder="name@bank" />
              </Field>
              <label className="flex items-center justify-between gap-3 text-sm font-medium sm:col-span-2">
                Default account
                <Switch checked={editing.account.isDefault} onCheckedChange={(v) => setField("isDefault", v)} disabled={accounts.length === 0 || (editing.index >= 0 && accounts[editing.index]?.isDefault)} />
              </label>
            </form>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" form="bank-account-form" disabled={save.isPending}>
              {save.isPending && <LoaderCircle className="h-4 w-4 animate-spin" />} Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
  );
}
