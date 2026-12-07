/**
 * How a subscription invoice is paid. The invoice's total includes one subscription period when one is waiting
 * (nothing is added on top); the rest is one "extra" payment. Both carry the invoice's id, so money is only
 * ever received once, through the invoice.
 */
import createHttpError from "http-errors";
import Document from "../model/document-model.js";
import Payment from "../model/payment-model.js";
import { receivePayment, today } from "./billing.js";
import { inr, invoiceDue, recordsOf, updateInvoices } from "./invoices.js";

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const receivedOn = async (invoice) => (await recordsOf(invoice)).filter((p) => p.status === "received");

/**
 * The first period is taken up front. It gets no dates here: the subscription starts only from the billing
 * start date set on the project, and this payment becomes its first period then.
 */
const upfrontPeriod = (invoice, project) => Payment.create({
  project: project._id, client: project.client, type: "subscription", amount: project.subscription.amount,
  billedAmount: project.subscription.amount, isPeriodCharge: true, upfront: true,
  dueDate: invoice.dueDate ?? today(), createdBy: invoice.createdBy,
});

const addExtra = async (invoice, project, amount) => {
  if (amount < 0.01) return;
  if (amount < 1) throw createHttpError(422, "The services on this invoice must come to at least ₹1.");
  await Payment.create({
    project: project._id, client: project.client, type: "extra", amount, invoice: invoice._id,
    dueDate: invoice.dueDate ?? today(), createdBy: invoice.createdBy,
  });
};

/** The oldest pending period that no invoice is collecting yet. */
const waitingPeriod = async (project) => {
  const rows = await Payment.find({ project: project._id, type: "subscription", status: "pending", invoice: null }).sort({ periodStart: 1 });
  for (const p of rows) {
    const ids = p.periodStart ? await Payment.find({ project: project._id, periodStart: p.periodStart }).distinct("_id") : [p._id];
    if (!(await Document.exists({ kind: "invoice", payment: { $in: ids } }))) return p;
  }
  return null;
};

/** What one period costs on an invoice, with the invoice's tax. */
const periodShare = (invoice, project) => round2(project.subscription.amount * (1 + (invoice.taxPercent || 0) / 100));

/**
 * The first period is the client's security: until it is paid or on an invoice, an invoice must be big enough
 * to contain it. Checked before saving.
 */
export const requireFirstPeriod = async (project, invoice, invoiceId = null) => {
  const sub = project.subscription;
  if (sub.stoppedAt && !sub.startDate) return;
  const taken = await Payment.exists({
    project: project._id, type: "subscription",
    $or: [{ status: "received" }, { invoice: { $nin: [null, invoiceId] } }],
  });
  const share = periodShare(invoice, project);
  if (!taken && invoiceDue(invoice) < share)
    throw createHttpError(422, `The first invoice must include the first subscription payment: make the total at least ${inr(share)}.`);
};

/** Links a saved invoice to what it collects. */
export const linkCharges = async (invoice, project, preferred = []) => {
  const sub = project.subscription;
  let rest = invoiceDue(invoice);
  // a period (with the invoice's tax) is covered only when the total is big enough to contain it
  const share = periodShare(invoice, project);
  if (rest >= share) {
    const first = !sub.startDate && !sub.anchorDate && !sub.stoppedAt
      && !(await Payment.exists({ project: project._id, upfront: true, status: { $ne: "cancelled" } }));
    // an edited invoice keeps collecting the period it had
    const kept = await Payment.findOne({ _id: { $in: preferred }, type: "subscription", status: "pending", invoice: null });
    const period = kept ?? (first ? await upfrontPeriod(invoice, project) : await waitingPeriod(project));
    if (period) {
      // a balance after a part payment keeps its own amount
      const amount = period.isPeriodCharge ? share : Math.min(period.amount, rest);
      period.set({ amount, invoice: invoice._id });
      await period.save();
      rest = round2(rest - amount);
    }
  }
  await addExtra(invoice, project, rest);
};

/** Frees an unpaid invoice's charges, so it can be changed or deleted. */
export const releaseCharges = async (invoice) => {
  const records = await recordsOf(invoice);
  if (records.some((p) => p.status === "received"))
    throw createHttpError(409, "Money has already been received on this invoice, so its amount can't be changed or deleted.");
  for (const p of records) {
    if (p.type === "extra" || (p.upfront && !p.periodStart)) await p.deleteOne();
    else await Payment.updateOne({ _id: p._id }, { invoice: null, amount: p.billedAmount ?? p.amount });
  }
  invoice.payment = null;
};

/** Edits that leave the money alone (wording, dates) stay possible after a payment. */
export const changesMoney = async (invoice, next) => (await receivedOn(invoice)).length > 0 && invoiceDue(invoice) !== invoiceDue(next);

/**
 * "Payment received" on an invoice. Without an amount the whole balance is received; a smaller amount pays
 * billing periods first and leaves the rest pending. Returns the payments that were received (none if settled).
 */
export const receiveOnInvoice = async (invoice, project, fields, amount) => {
  let records = await recordsOf(invoice);
  // invoices made before charges were linked may ask for more than their payments do
  const missing = round2(invoiceDue(invoice) - records.reduce((s, p) => s + p.amount, 0));
  if (missing >= 1) {
    await addExtra(invoice, project, missing);
    records = await recordsOf(invoice);
  }
  const pending = records.filter((p) => p.status === "pending")
    .sort((a, b) => (a.type === "extra") - (b.type === "extra") || (a.periodStart?.getTime() ?? 0) - (b.periodStart?.getTime() ?? 0)); // periods first, oldest first
  if (!pending.length) return { paid: [], records };
  if (!fields.method) throw createHttpError(422, "Select how the money was received.");

  const total = round2(pending.reduce((s, p) => s + p.amount, 0));
  let left = amount === undefined ? total : round2(amount);
  if (left > total) throw createHttpError(422, `Only ${inr(total)} is pending on this invoice.`);

  const paid = [];
  for (const p of pending) {
    if (left < 0.01) break;
    const take = Math.min(left, p.amount);
    // the transaction reference is kept once: the same one can't be recorded twice on a project
    paid.push(await receivePayment(p, project, { ...fields, reference: paid.length ? "" : fields.reference }, take));
    left = round2(left - take);
  }
  await updateInvoices(paid[0], project);
  return { paid, records: await recordsOf(invoice) };
};
