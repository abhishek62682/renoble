import Document from "../model/document-model.js";
import Payment from "../model/payment-model.js";
import Project from "../model/project-model.js";

const cents = (n) => Math.round((Number(n) || 0) * 100) / 100;

/** ₹4,000 · ₹1,25,000 · ₹4,500.50 — paise only when there are any. */
export const inr = (n) => {
  const v = cents(n);
  const d = Number.isInteger(v) ? 0 : 2;
  return "₹" + v.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });
};

/** ["Website Development", "App Development"] → "Website & App Development". */
export const serviceTitle = (services = [], fallback = "") => {
  const list = (services || []).map((s) => String(s).trim()).filter(Boolean);
  if (!list.length) return fallback;
  if (list.length === 1) return list[0];
  const words = list.map((s) => s.split(/\s+/));
  const last = words[0].at(-1);
  const shared = words.every((w) => w.length > 1 && w.at(-1).toLowerCase() === last.toLowerCase());
  if (!shared) return list.join(", ");
  const heads = words.map((w) => w.slice(0, -1).join(" "));
  return `${heads.slice(0, -1).join(", ")} & ${heads.at(-1)} ${last}`;
};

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

  const sum = (rows) => rows.reduce((s, p) => s + p.amount, 0);
  const at = Math.min(...mine.map((p) => p.confirmedAt ?? p.createdAt));
  const earlier = (await recordsOf(invoice)).filter((p) => p.status === "received" && !ids.includes(String(p._id)) && (p.confirmedAt ?? p.createdAt) < at);
  // the invoice amount is what the invoice asked for; payments made before it was raised are not part of it
  const total = invoiceDue(invoice);
  const paidBefore = cents(sum(earlier));
  const received = cents(sum(mine));
  // one-time projects: the project value and everything received on it before this receipt
  const project = await Project.findById(invoice.project).select("pricingType oneTime");
  let projectTotal = null, projectPaidBefore = 0;
  if (project?.pricingType === "one_time" && invoice.part !== "extra") {
    projectTotal = invoice.projectTotal ?? project.oneTime?.totalPrice ?? null;
    const before = await Payment.find({ project: project._id, status: "received", type: { $ne: "extra" }, _id: { $nin: ids } });
    projectPaidBefore = cents(sum(before.filter((p) => (p.confirmedAt ?? p.createdAt) < at)));
  }
  return {
    invoiceNumber: invoice.number,
    projectTotal, projectPaidBefore,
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
  for (const inv of invoices) {
    const records = await recordsOf(inv);
    let paid;
    if (project.pricingType === "subscription") {
      if (!records.some((p) => p.status === "received")) continue;
      paid = !records.some((p) => p.status === "pending");
    } else {
      // only money received against this invoice counts towards it (not the project's earlier payments)
      const got = cents(records.filter((p) => p.status === "received").reduce((s, p) => s + p.amount, 0));
      if (got <= 0) continue;
      paid = got >= invoiceDue(inv);
    }
    inv.status = paid ? "paid" : "partially_paid";
    await inv.save();
  }
};

/**
 * One-time project: what has been received, what other open invoices still ask for, and what is left to invoice.
 * Remaining = project total − payments received − amounts already invoiced but not yet paid.
 */
export const oneTimeBalance = async (project, exceptInvoiceId = null) => {
  const total = cents(project.oneTime?.totalPrice ?? 0);
  const received = cents((await Payment.find({ project: project._id, status: "received", type: { $ne: "extra" } }).select("amount")).reduce((s, p) => s + p.amount, 0));
  // invoices made for something else are not part of the project price
  const filter = { kind: "invoice", project: project._id, status: { $ne: "paid" }, part: { $ne: "extra" } };
  if (exceptInvoiceId) filter._id = { $ne: exceptInvoiceId };
  let open = 0;
  for (const inv of await Document.find(filter)) {
    const got = (await recordsOf(inv)).filter((p) => p.status === "received").reduce((s, p) => s + p.amount, 0);
    open += Math.max(invoiceDue(inv) - got, 0);
  }
  open = cents(open);
  return { total, received, open, remaining: cents(Math.max(total - received - open, 0)) };
};

const monthOf = (d, long) => d.toLocaleDateString("en-GB", { month: long ? "long" : "short", year: "numeric", timeZone: "UTC" });
/** The month a billing period is for: "December 2026", or "Dec 2026 – Feb 2027" when it spans several. */
export const periodMonth = (start, end) => {
  if (!start) return "";
  const s = new Date(start), e = new Date(end ?? start);
  // a one-month period (7 Dec – 6 Jan) is for its first month: "December 2026"
  const after = new Date(e.getTime() + 86_400_000);
  const months = (after.getUTCFullYear() - s.getUTCFullYear()) * 12 + after.getUTCMonth() - s.getUTCMonth();
  return months <= 1 ? monthOf(s, true) : `${monthOf(s)} – ${monthOf(new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + months - 1)))}`; // Dec 7 – Mar 6: Dec – Feb
};
/** "Monthly subscription (December 2026)" */
export const subscriptionLine = (frequency, start, end) =>
  `${(frequency || "monthly").replace(/^./, (c) => c.toUpperCase())} subscription (${periodMonth(start, end)})`;
