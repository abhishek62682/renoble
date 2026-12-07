/** Subscription invoices that make themselves: one for every billing period that is asked for. */
import Client from "../model/client-model.js";
import Document from "../model/document-model.js";
import Payment from "../model/payment-model.js";
import { loadSettings, pickBank } from "../model/settings-model.js";
import { makeNumber } from "./numbering.js";
import { invoiceDue, recordsOf, serviceTitle, subscriptionLine } from "./invoices.js";


// the default bank account, printed when it has any details
const bankBlock = (biz) => {
  const b = pickBank(biz);
  return { ...b, show: !!(b.accountNumber || b.upi || b.ifsc) };
};

/**
 * Creates the missing invoices of a project's pending periods. Each period gets one only once, so a deleted
 * invoice does not come back. A new client's first invoice (with the quoted services) is still made by hand.
 */
export const invoicePeriods = async (project, issueDate) => {
  const rows = await Payment.find({
    project: project._id, type: "subscription", status: "pending", isPeriodCharge: true,
    periodStart: { $ne: null }, invoice: null, autoInvoiced: { $ne: true },
  }).sort({ periodStart: 1 });
  if (!rows.length) return;
  const invoiced = await Document.exists({ project: project._id, kind: "invoice" });
  if (!invoiced && (await Document.exists({ project: project._id, kind: "quotation", status: "approved" }))) return;

  const [client, biz] = await Promise.all([Client.findById(project.client), loadSettings()]);
  for (const row of rows) {
    const parts = await Payment.find({ project: project._id, periodStart: row.periodStart }).distinct("_id");
    if (await Document.exists({ kind: "invoice", payment: { $in: parts } })) continue; // invoiced the older way
    // claim the period first, so two runs at the same moment can't both invoice it
    const period = await Payment.findOneAndUpdate({ _id: row._id, invoice: null, autoInvoiced: { $ne: true } }, { autoInvoiced: true }, { returnDocument: "after" });
    if (!period) continue;
    try {
      const rate = period.amount;
      const invoice = await Document.create({
        kind: "invoice",
        showQr: true,
        number: await makeNumber("invoice", issueDate),
        status: "sent",
        project: project._id,
        client: project.client,
        issueDate,
        dueDate: period.dueDate,
        billedTo: { name: project.businessName || client?.name, address: client?.address, phone: client?.phone, email: client?.email },
        from: { name: biz.businessName, address: biz.address, phone: biz.phone, email: biz.email, website: biz.website },
        items: [{
          title: serviceTitle(project.services, project.name),
          description: subscriptionLine(project.subscription.frequency, period.periodStart, period.periodEnd),
          qty: 1,
          rate,
        }],
        taxPercent: biz.taxPercent,
        bank: bankBlock(biz),
        thankYou: biz.invoiceThankYou,
        terms: biz.invoiceTerms,
        createdBy: project.createdBy,
      });
      period.set({ invoice: invoice._id, amount: Math.round(rate * (100 + (biz.taxPercent || 0))) / 100 });
      await period.save();
    } catch (e) {
      await Payment.updateOne({ _id: period._id }, { autoInvoiced: false }); // try again on the next run
      throw e;
    }
  }
};

/**
 * A one-time project with an advance gets its advance request and invoice as soon as it is saved.
 * Only done once: later changes to the advance or a deleted invoice don't make another.
 */
export const invoiceAdvance = async (project) => {
  const advance = project.oneTime?.advanceAmount ?? 0;
  const total = project.oneTime?.totalPrice ?? 0;
  if (project.pricingType !== "one_time" || !(advance > 0) || !(total > 0)) return;
  if (await Payment.exists({ project: project._id, type: "advance", status: { $ne: "cancelled" } })) return;

  const [client, biz] = await Promise.all([Client.findById(project.client), loadSettings()]);
  const issueDate = new Date();
  const dueDate = new Date(issueDate.getTime() + (biz.invoiceDueDays ?? 7) * 86_400_000);
  const payment = await Payment.create({
    project: project._id, client: project.client, type: "advance", amount: advance, dueDate, createdBy: project.createdBy,
  });
  const service = serviceTitle(project.services, project.name);
  await Document.create({
    kind: "invoice",
    number: await makeNumber("invoice", issueDate),
    status: "sent",
    part: "advance",
    project: project._id,
    client: project.client,
    payment: payment._id,
    issueDate,
    dueDate,
    billedTo: { name: project.businessName || client?.name, address: client?.address, phone: client?.phone, email: client?.email },
    from: { name: biz.businessName, address: biz.address, phone: biz.phone, email: biz.email, website: biz.website },
    items: [{ title: service, description: "Advance payment for the project", qty: 1, rate: advance }],
    projectTotal: total,
    paidBefore: 0,
    taxPercent: 0,
    showQr: true,
    bank: bankBlock(biz),
    thankYou: biz.invoiceThankYou,
    terms: biz.invoiceTerms,
    createdBy: project.createdBy,
  });
};

/**
 * After a one-time project's price or advance is edited, its unpaid invoices follow:
 * the advance invoice takes the new advance, every open invoice the new project total,
 * and each one's payment request the invoice's new amount. Invoices with money received stay as issued.
 */
export const syncOneTimeInvoices = async (project) => {
  if (project.pricingType !== "one_time") return;
  const total = project.oneTime?.totalPrice ?? 0;
  const advance = project.oneTime?.advanceAmount ?? 0;
  const open = await Document.find({ kind: "invoice", project: project._id, status: { $in: ["draft", "sent"] } });
  for (const inv of open) {
    const records = await recordsOf(inv);
    if (records.some((p) => p.status === "received")) continue;
    if (total > 0 && inv.projectTotal != null) inv.projectTotal = total;
    if (inv.part === "advance" && advance > 0 && inv.items.length === 1) {
      inv.items[0].qty = 1;
      inv.items[0].rate = advance;
    }
    await inv.save();
    await syncRequest(inv);
  }
};

/** An unpaid invoice's own payment request asks for what the invoice asks for. */
export const syncRequest = async (inv) => {
  const due = invoiceDue(inv);
  if (!inv.payment || due < 1) return;
  if ((await recordsOf(inv)).some((p) => p.status === "received")) return; // part-paid: the request keeps what is left
  await Payment.updateOne({ _id: inv.payment, status: "pending" }, { amount: due });
};
