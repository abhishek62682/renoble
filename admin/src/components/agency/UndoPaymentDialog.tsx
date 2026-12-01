import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { revertPayment } from "@/config/api/agency.api";
import { ConfirmDialog, errMsg } from "@/components/agency/common";
import { useRefreshMoney } from "@/components/agency/PaymentDialogs";
import type { DocumentRecord } from "@/types/agency";

/** For a payment recorded by mistake: takes back the latest one on this invoice. */
export function UndoPaymentDialog({ invoice, onOpenChange }: { invoice: DocumentRecord | null; onOpenChange: (o: boolean) => void }) {
  const refresh = useRefreshMoney();
  const undo = useMutation({
    mutationFn: () => revertPayment(invoice!._id),
    onSuccess: () => { refresh(); toast.success("Payment undone"); onOpenChange(false); },
    onError: (e) => { toast.error(errMsg(e)); onOpenChange(false); },
  });
  return (
    <ConfirmDialog
      open={!!invoice} onOpenChange={onOpenChange} pending={undo.isPending} title={`Undo the last payment on ${invoice?.number}?`}
      description="The money goes back to pending and the receipt for that payment is deleted. Use this only for a payment recorded by mistake."
      confirmLabel="Undo payment" onConfirm={() => undo.mutate()}
    />
  );
}
