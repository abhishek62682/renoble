import Document from "../model/document-model.js";
import Payment from "../model/payment-model.js";

/** Marks the invoices touched by a received payment as paid or partially paid. */
export const updateInvoices = async (payment, project) => {
  // a billing period can be paid in parts, and its invoice may sit on any of them
  const parts = payment.periodStart
    ? await Payment.find({ project: project._id, periodStart: payment.periodStart, status: { $ne: "cancelled" } })
    : [payment];
  const invoices = await Document.find({ kind: "invoice", payment: { $in: parts.map((p) => p._id) } });
  if (!invoices.length) return;
  const settled = !parts.some((p) => p.status === "pending");
  const received = (await Payment.find({ project: project._id, status: "received" }).select("amount")).reduce((s, p) => s + p.amount, 0);
  for (const inv of invoices) {
    const sub = inv.items.reduce((s, i) => s + i.qty * i.rate, 0);
    const total = sub + (sub * (inv.taxPercent || 0)) / 100;
    const paid = project.pricingType === "subscription" ? settled : received >= total;
    inv.status = paid ? "paid" : "partially_paid";
    await inv.save();
  }
};
