import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { BadgeCheck, CirclePlus, Receipt, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { receiptForInvoice } from "@/config/api/agency.api";
import { EmptyState, RowActions, StatusBadge, TextLink, errMsg } from "@/components/agency/common";
import { UndoPaymentDialog } from "@/components/agency/UndoPaymentDialog";
import { InvoiceReceiptDialog, useRefreshMoney } from "@/components/agency/PaymentDialogs";
import { calcTotals, docPath, formatDate, formatINR, isInvoiced, isOverdue, periodLabel, type DocumentRecord, type Payment, type Project } from "@/types/agency";

const sum = (rows: Payment[]) => rows.reduce((s, p) => s + p.amount, 0);

/** A subscription's money in one list: each invoice with one button. */
export function SubscriptionBilling({ project, payments, documents }: { project: Project; payments: Payment[]; documents: DocumentRecord[] }) {
  const navigate = useNavigate();
  const refresh = useRefreshMoney();
  const [paying, setPaying] = useState<{ invoice: DocumentRecord; pending: number } | null>(null);
  const [undoing, setUndoing] = useState<DocumentRecord | null>(null);
  const openReceipt = useMutation({
    mutationFn: (id: string) => receiptForInvoice(id),
    onSuccess: (r) => { refresh(); navigate(docPath(r)); },
    onError: (e) => toast.error(errMsg(e)),
  });

  const invoices = documents.filter((d) => d.kind === "invoice");
  const rows = invoices.map((invoice) => {
    const own = payments.find((p) => p._id === invoice.payment);
    const records = payments.filter((p) => p.status !== "cancelled" && (p.invoice === invoice._id
      || (own && (own.periodStart ? p.periodStart === own.periodStart : p._id === own._id))));
    const received = sum(records.filter((p) => p.status === "received"));
    const pending = Math.round((calcTotals(invoice).due - received) * 100) / 100;
    return { invoice, records, received, pending: invoice.status === "paid" ? 0 : Math.max(pending, 0) };
  });
  // money recorded before invoices became the only way to receive it
  const loose = payments.filter((p) => p.status === "received" && !isInvoiced(p, payments, invoices));
  const create = () => navigate(`/dashboard/invoices/create?project=${project._id}`);

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button onClick={create}><CirclePlus className="h-4 w-4" /> Create invoice</Button>
      </div>
      {!rows.length && !loose.length ? <EmptyState text="No invoices yet." /> : (
        <div className="overflow-x-auto rounded-2xl border bg-card">
          <Table>
            <TableHeader><TableRow><TableHead>Invoice</TableHead><TableHead className="text-right">Amount</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map(({ invoice, records, received, pending }) => (
                <TableRow key={invoice._id}>
                  <TableCell>
                    {invoice.status === "paid" ? <span className="font-medium">{invoice.number}</span> : <TextLink to={docPath(invoice)}>{invoice.number}</TextLink>}
                    <div className="text-xs text-muted-foreground">{[formatDate(invoice.issueDate), ...records.filter((p) => p.periodStart && p.isPeriodCharge !== false).map(periodLabel)].join(" · ")}</div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatINR(calcTotals(invoice).due)}
                    {received > 0 && pending > 0 && <div className="text-xs text-muted-foreground">{formatINR(pending)} pending</div>}
                  </TableCell>
                  <TableCell><StatusBadge value={records.some(isOverdue) ? "overdue" : invoice.status} /></TableCell>
                  <TableCell>
                    <RowActions actions={[
                      { label: "Payment received", icon: BadgeCheck, hidden: pending <= 0, onClick: () => setPaying({ invoice, pending }) },
                      { label: "View receipt", icon: Receipt, hidden: !(received > 0 && pending <= 0), disabled: openReceipt.isPending, onClick: () => openReceipt.mutate(invoice._id) },
                      { label: "Undo payment", icon: Undo2, hidden: received <= 0, onClick: () => setUndoing(invoice) },
                    ]} />
                  </TableCell>
                </TableRow>
              ))}
              {loose.map((p) => {
                const rc = documents.find((d) => d.kind === "receipt" && (d.payment === p._id || d.covers?.includes(p._id)));
                return (
                  <TableRow key={p._id}>
                    <TableCell><div className="font-medium">Received without invoice</div><div className="text-xs text-muted-foreground">{periodLabel(p) || formatDate(p.receivedDate)}</div></TableCell>
                    <TableCell className="text-right tabular-nums">{formatINR(p.amount)}</TableCell>
                    <TableCell><StatusBadge value="paid" /></TableCell>
                    <TableCell>{rc && <RowActions actions={[{ label: "View receipt", icon: Receipt, onClick: () => navigate(docPath(rc)) }]} />}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
      <UndoPaymentDialog invoice={undoing} onOpenChange={(o) => !o && setUndoing(null)} />
      <InvoiceReceiptDialog invoice={paying?.invoice ?? null} pending={paying?.pending} onOpenChange={(o) => !o && setPaying(null)} onDone={(r) => navigate(docPath(r))} />
    </div>
  );
}
