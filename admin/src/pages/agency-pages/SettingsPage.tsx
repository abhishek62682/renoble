import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { getSettings, saveSettings } from "@/config/api/agency.api";
import { Field, PageHeader, errMsg } from "@/components/agency/common";
import type { BusinessSettings } from "@/types/agency";
import type { ApiAxiosError } from "@/types/error";
import upiQr from "@/assets/upi-qr.png";

/** One place for your own business details. Every quotation, invoice and receipt picks these up. */
export default function SettingsPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["settings"], queryFn: getSettings });
  const [form, setForm] = useState<BusinessSettings | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => { if (data) setForm({ ...data }); }, [data]);

  const save = useMutation({
    mutationFn: () => saveSettings(form!),
    onSuccess: (s) => { qc.setQueryData(["settings"], s); toast.success("Settings saved"); setErrors({}); },
    onError: (e: ApiAxiosError) => {
      const fe = e.response?.data?.fieldErrors;
      if (fe) setErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v[0]?.message ?? "Invalid"])));
      toast.error(errMsg(e));
    },
  });

  if (isLoading || !form) return <Skeleton className="h-96 w-full" />;
  const set = <K extends keyof BusinessSettings>(k: K, v: BusinessSettings[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const num = (v: string) => (v === "" ? 0 : Number(v));

  return (
    <form
      className="mx-auto w-full max-w-3xl space-y-4"
      onSubmit={(e) => { e.preventDefault(); if (form.businessName.trim().length < 2) return setErrors({ businessName: "Business name is required" }); save.mutate(); }}
    >
      <PageHeader title="Settings" description="Used on your quotations, invoices and receipts." />

      <Card>
        <CardHeader><CardTitle className="text-base">Your business</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Business name" required error={errors.businessName}>
            <Input value={form.businessName} onChange={(e) => set("businessName", e.target.value)} />
          </Field>
          <Field label="Phone" error={errors.phone}><Input value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+91 …" /></Field>
          <Field label="Email" error={errors.email}><Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} /></Field>
          <Field label="Website" error={errors.website}>
            <Input value={form.website} onChange={(e) => set("website", e.target.value)} placeholder="renoble.agency" />
          </Field>
          <Field label="Address" className="sm:col-span-2" error={errors.address}>
            <Textarea rows={2} value={form.address} onChange={(e) => set("address", e.target.value)} placeholder={"Street, area\nCity, State – PIN"} />
          </Field>
        </CardContent>
      </Card>

      <BankCard settings={form} />

      <Card>
        <CardHeader><CardTitle className="text-base">Document defaults</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Tax (%)" error={errors.taxPercent}><Input type="number" min={0} max={100} value={form.taxPercent} onChange={(e) => set("taxPercent", num(e.target.value))} /></Field>
            <Field label="Invoice due (days)" error={errors.invoiceDueDays}><Input type="number" min={0} value={form.invoiceDueDays} onChange={(e) => set("invoiceDueDays", num(e.target.value))} /></Field>
            <Field label="Quotation valid (days)" error={errors.quotationValidDays}><Input type="number" min={0} value={form.quotationValidDays} onChange={(e) => set("quotationValidDays", num(e.target.value))} /></Field>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Invoice notes</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <Field label="Closing note" error={errors.invoiceThankYou}><Input value={form.invoiceThankYou} onChange={(e) => set("invoiceThankYou", e.target.value)} /></Field>
          <Field label="Notes & terms" error={errors.invoiceTerms}><Textarea rows={3} value={form.invoiceTerms} onChange={(e) => set("invoiceTerms", e.target.value)} /></Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Quotation notes</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <Field label="Closing note" error={errors.quotationThankYou}><Input value={form.quotationThankYou} onChange={(e) => set("quotationThankYou", e.target.value)} /></Field>
          <Field label="Terms (one-time projects)" error={errors.quotationTerms}><Textarea rows={3} value={form.quotationTerms} onChange={(e) => set("quotationTerms", e.target.value)} /></Field>
          <Field label="Terms (subscription projects)" error={errors.quotationSubscriptionTerms}><Textarea rows={5} value={form.quotationSubscriptionTerms ?? ""} onChange={(e) => set("quotationSubscriptionTerms", e.target.value)} /></Field>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <LoaderCircle className="h-4 w-4 animate-spin" />} Save settings
        </Button>
      </div>
    </form>
  );
}

/** Read-only on purpose: payment details can't be changed from the app. */
function BankCard({ settings: s }: { settings: BusinessSettings }) {
  const rows = [
    ["Account holder", s.bankAccountName], ["Account number", s.bankAccountNumber], ["IFSC code", s.bankIfsc],
    ["Branch", s.bankBranch], ["UPI ID", s.bankUpi],
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Bank details</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <dl className="grid flex-1 gap-4 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="break-all text-sm font-medium">{value || "—"}</dd>
            </div>
          ))}
        </dl>
        <figure className="shrink-0 self-center text-center sm:self-start">
          <img src={upiQr} alt="UPI payment QR code" className="h-36 w-36 rounded-lg border bg-white" />
          <figcaption className="mt-1 text-xs text-muted-foreground">Payment QR code</figcaption>
        </figure>
      </CardContent>
    </Card>
  );
}
