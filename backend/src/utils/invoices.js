import Document from "../model/document-model.js";
import Payment from "../model/payment-model.js";

/** What an invoice asks the client to pay. */
export const invoiceDue = (inv) => {
  const sub = inv.items.reduce((s, i) => s + i.qty * i.rate, 0);
  const total = sub + (sub * (inv.taxPercent || 0)) / 100 - (inv.advanceReceived || 0);
  return Math.round(Math.max(total, 0) * 100) / 100;
};

/** The payments an invoice collects. A billing period paid in parts counts with all its parts. */
export const recordsOf = async (inv) => {
  const own = inv.payment ? await Payment.findById(inv.payment) : null;
  const or = [{ invoice: inv._id }];
  if (own) or.push(own.periodStart ? { project: own.project, periodStart: own.periodStart } : { _id: own._id });
  return Payment.find({ $or: or, status: { $ne: "cancelled" } });
};

/**
 * A receipt as it stood when issued: what the invoice was for, what had been paid before,
 * what this receipt acknowledges and what was still pending. Null when no invoice is involved.
 */
export const receiptSettlement = async (receipt) => {
  const ids = (receipt.covers?.length ? receipt.covers : [receipt.payment]).filter(Boolean).map((i) => String(i._id ?? i));
  const mine = await Payment.find({ _id: { $in: ids }, status: "received" });
  if (!mine.length) return null;
  const or = [{ payment: { $in: ids } }, { _id: { $in: mine.map((p) => p.invoice).filter(Boolean) } }];
  // an invoice may sit on another part of the same billing period
  for (const p of mine.filter((x) => x.periodStart)) {
    or.push({ payment: { $in: await Payment.find({ project: p.project, periodStart: p.periodStart }).distinct("_id") } });
  }
  const invoice = await Document.findOne({ kind: "invoice", $or: or });
  if (!invoice) return null;

  const cents = (n) => Math.round(n * 100) / 100;
  const sum = (rows) => rows.reduce((s, p) => s + p.amount, 0);
  const at = Math.min(...mine.map((p) => p.confirmedAt ?? p.createdAt));
  const earlier = (await recordsOf(invoice)).filter((p) => p.status === "received" && !ids.includes(String(p._id)) && (p.confirmedAt ?? p.createdAt) < at);
  const total = cents(invoiceDue(invoice) + (invoice.advanceReceived || 0));
  const paidBefore = cents((invoice.advanceReceived || 0) + sum(earlier));
  const received = cents(sum(mine));
  return {
    invoiceNumber: invoice.number,
    items: invoice.items.map(({ title, description, qty, rate }) => ({ title, description, qty, rate })),
    taxPercent: invoice.taxPercent || 0,
    total, paidBefore, received,
    balance: cents(Math.max(total - paidBefore - received, 0)),
  };
};

/** Marks the invoices touched by a received payment as paid or partially paid. */
export const updateInvoices = async (payment, project) => {
  // a billing period can be paid in parts, and its invoice may sit on any of them
  const parts = payment.periodStart
    ? await Payment.find({ project: project._id, periodStart: payment.periodStart })
    : [payment];
  const invoices = await Document.find({
    kind: "invoice",
    $or: [{ payment: { $in: parts.map((p) => p._id) } }, { _id: { $in: parts.map((p) => p.invoice).filter(Boolean) } }],
  });
  if (!invoices.length) return;
  const received = (await Payment.find({ project: project._id, status: "received" }).select("amount")).reduce((s, p) => s + p.amount, 0);
  for (const inv of invoices) {
    let paid;
    if (project.pricingType === "subscription") {
      const records = await recordsOf(inv);
      if (!records.some((p) => p.status === "received")) continue;
      paid = !records.some((p) => p.status === "pending");
    } else {
      const sub = inv.items.reduce((s, i) => s + i.qty * i.rate, 0);
      paid = received >= sub + (sub * (inv.taxPercent || 0)) / 100;
    }
    inv.status = paid ? "paid" : "partially_paid";
    await inv.save();
  }
};
