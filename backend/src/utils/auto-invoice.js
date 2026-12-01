/** Subscription invoices that make themselves: one for every billing period that is asked for. */
import Client from "../model/client-model.js";
import Document from "../model/document-model.js";
import Payment from "../model/payment-model.js";
import { loadSettings } from "../model/settings-model.js";
import { makeNumber } from "./numbering.js";

const day = (d) => d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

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
        number: await makeNumber("invoice", issueDate),
        status: "sent",
        project: project._id,
        client: project.client,
        issueDate,
        dueDate: period.dueDate,
        billedTo: { name: project.businessName || client?.name, address: client?.address, phone: client?.phone, email: client?.email },
        from: { name: biz.businessName, address: biz.address, phone: biz.phone, email: biz.email, website: biz.website },
        items: [{
          title: project.services?.length ? project.services.join(", ") : project.name,
          description: `Subscription · ${project.subscription.frequency}\n${day(period.periodStart)} to ${day(period.periodEnd)}`,
          qty: 1,
          rate,
        }],
        taxPercent: biz.taxPercent,
        bank: {
          show: !!(biz.bankAccountNumber || biz.bankUpi || biz.bankIfsc),
          accountName: biz.bankAccountName || biz.businessName, accountNumber: biz.bankAccountNumber,
          ifsc: biz.bankIfsc, branch: biz.bankBranch, upi: biz.bankUpi,
        },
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
  const percent = Math.round((advance / total) * 10_000) / 100;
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
    items: [{
      title: project.services?.length ? project.services.join(", ") : project.name,
      description: `Advance payment (${percent}%)`,
      qty: 1,
      rate: advance,
    }],
    taxPercent: 0,
    bank: {
      show: !!(biz.bankAccountNumber || biz.bankUpi || biz.bankIfsc),
      accountName: biz.bankAccountName || biz.businessName, accountNumber: biz.bankAccountNumber,
      ifsc: biz.bankIfsc, branch: biz.bankBranch, upi: biz.bankUpi,
    },
    thankYou: biz.invoiceThankYou,
    terms: biz.invoiceTerms,
    createdBy: project.createdBy,
  });
};
