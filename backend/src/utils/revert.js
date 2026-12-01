/** Undoing a payment that was recorded by mistake. */
import createHttpError from "http-errors";
import Document from "../model/document-model.js";
import Payment from "../model/payment-model.js";
import { syncSubscription } from "./billing.js";
import { recordsOf } from "./invoices.js";

const cents = (n) => Math.round(n * 100) / 100;

/** The pending row left over when `p` was only paid in part. */
const balanceOf = (p) => Payment.findOne({
  _id: { $ne: p._id }, project: p.project, type: p.type, status: "pending", note: "Balance after part payment",
  ...(p.periodStart ? { periodStart: p.periodStart } : { periodStart: null, invoice: p.invoice }),
});

/**
 * Takes back the latest payment recorded on an invoice: the money is pending again, its receipt is removed and
 * the invoice and project statuses follow. Press again to take back the one before it.
 */
export const revertLastPayment = async (invoice, project) => {
  const received = (await recordsOf(invoice)).filter((p) => p.status === "received");
  if (!received.length) throw createHttpError(409, "No payment has been received on this invoice.");
  const when = (p) => (p.confirmedAt ?? p.createdAt).getTime();
  const latest = Math.max(...received.map(when));
  const group = received.filter((p) => when(p) === latest); // one "Payment received" can cover several rows

  await Document.deleteMany({ kind: "receipt", $or: [{ payment: { $in: group.map((p) => p._id) } }, { covers: { $in: group.map((p) => p._id) } }] });

  for (const p of group) {
    // a one-time payment that was created by receiving it (not requested earlier) simply goes away
    if (project.pricingType === "one_time" && p.confirmedAt && Math.abs(p.confirmedAt - p.createdAt) < 5000) {
      await p.deleteOne();
      invoice.payment = null;
      continue;
    }
    const balance = await balanceOf(p);
    if (balance) {
      p.amount = cents(p.amount + balance.amount);
      await balance.deleteOne();
    }
    p.set({ status: "pending", receivedDate: null, method: null, reference: "", confirmedBy: null, confirmedAt: null });
    await p.save();
  }

  const stillPaid = (await recordsOf(invoice)).some((p) => p.status === "received");
  invoice.status = stillPaid ? "partially_paid" : "sent";
  await invoice.save();

  // the first subscription payment is what started the project: without it, it is waiting again
  if (project.pricingType === "subscription" && project.status === "ongoing") {
    const periods = await Payment.find({ project: project._id, type: "subscription", status: { $ne: "cancelled" } }).sort({ periodStart: 1 });
    const first = periods.filter((p) => p.periodStart?.getTime() === periods[0]?.periodStart?.getTime());
    const undone = new Set(group.map((p) => String(p._id)));
    if (first.some((p) => undone.has(String(p._id)))) {
      project.status = "awaiting_payment";
      await project.save();
    }
  }
  await syncSubscription(project);
};
