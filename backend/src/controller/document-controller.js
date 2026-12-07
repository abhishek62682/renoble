import createHttpError from "http-errors";
import Document from "../model/document-model.js";
import Project from "../model/project-model.js";
import Payment from "../model/payment-model.js";
import Client from "../model/client-model.js";
import { loadSettings, pickBank } from "../model/settings-model.js";
import { oid, ok, paginationMeta, parsePaging } from "../utils/agency.js";
import { afterSubscriptionPayment, receivePayment } from "../utils/billing.js";
import { changesMoney, linkCharges, receiveOnInvoice, releaseCharges, requireFirstPeriod } from "../utils/charges.js";
import { revertLastPayment } from "../utils/revert.js";
import { syncRequest } from "../utils/auto-invoice.js";
import { makeNumber, peekNumber } from "../utils/numbering.js";
import { inr, invoiceDue, oneTimeBalance, receiptSettlement, recordsOf, serviceTitle, subscriptionLine } from "../utils/invoices.js";

// GET /documents/next-number?kind=invoice&date=2026-04-10 — the number the next save will get
export const nextNumber = async (req, res) => {
  const kind = ["quotation", "invoice", "receipt"].includes(req.query.kind) ? req.query.kind : "invoice";
  const date = req.query.date ? new Date(req.query.date) : new Date();
  ok(res, { number: await peekNumber(kind, isNaN(date) ? new Date() : date) }, "Next number.");
};

const duplicate = (e, msg) => {
  if (e.code === 11000) throw createHttpError(409, msg);
  throw e;
};

const populate = (q) => q.populate("project", "name pricingType").populate("client", "name company");

const withSettlement = async (doc) =>
  doc.kind === "receipt" ? { ...doc.toObject(), settlement: await receiptSettlement(doc) } : doc;

// GET /documents?kind=&project=&status=&page=&limit=
export const listDocuments = async (req, res) => {
  const { page, limit, skip } = parsePaging(req);
  const filter = {};
  if (req.query.kind) filter.kind = req.query.kind;
  if (req.query.project) filter.project = oid(req.query.project);
  if (req.query.status) filter.status = req.query.status;
  const [data, total] = await Promise.all([
    populate(Document.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)),
    Document.countDocuments(filter),
  ]);
  ok(res, await Promise.all(data.map(withSettlement)), "Documents fetched.", 200, { pagination: paginationMeta(total, page, limit) });
};

export const getDocument = async (req, res) => {
  const doc = await populate(Document.findById(oid(req.params.id)));
  if (!doc) throw createHttpError(404, "Document not found.");
  // the footer (website · phone | email) is the same on every document: fill what an older document was saved without
  const biz = await loadSettings();
  const out = await withSettlement(doc);
  const data = typeof out.toObject === "function" ? out.toObject() : out;
  const from = data.from || {};
  data.from = { ...from, phone: from.phone || biz.phone, email: from.email || biz.email, website: from.website || biz.website };
  ok(res, data, "Document fetched.");
};

const BANK_KEYS = ["accountName", "accountNumber", "ifsc", "branch", "upi"];

// The bank block printed on invoices is never taken from the request: only which saved account to use.
const savedBank = async (accountId) => pickBank(await loadSettings(), accountId);

// A subscription request always asks for exactly what its invoice says.
/**
 * One-time invoice: it asks only for money not yet received or invoiced, and it records the project total and
 * the payments received so far (printed as "Project Total" and "Previous Payments Received").
 */
const checkOneTime = async (project, inv, existing = null) => {
  const amount = invoiceDue(inv);
  if (amount < 1) throw createHttpError(422, "The invoice amount must be at least ₹1.");
  const balance = await oneTimeBalance(project, existing?._id);
  const { total, received } = balance;
  // money already received on the invoice being edited still belongs to it
  const own = existing ? (await recordsOf(existing)).filter((p) => p.status === "received").reduce((s, p) => s + p.amount, 0) : 0;
  const remaining = Math.round((balance.remaining + own) * 100) / 100;
  if (amount > remaining + 0.001)
    throw createHttpError(422, remaining > 0
      ? `The invoice amount is more than the balance left to invoice (${inr(remaining)}).`
      : "Nothing is left to invoice on this project: everything is already received or invoiced.");
  return { projectTotal: total, paidBefore: received };
};

// POST /documents — quotation or invoice (number is always assigned by the server)
export const createDocument = async (req, res) => {
  const { kind, project: projectId, client: clientId, payment: paymentId, ...rest } = req.body;
  if (kind !== "invoice") delete rest.part;
  if (kind === "invoice" && !projectId) throw createHttpError(422, "Select a project for the invoice.");
  const project = projectId ? await Project.findById(oid(projectId)) : null;
  if (projectId && !project) throw createHttpError(404, "Project not found.");
  const client = project ? { _id: project.client } : clientId ? await Client.findById(oid(clientId)).select("_id") : null;
  if (!client) throw createHttpError(404, "Select a client or lead for the quotation.");

  let payment = null;
  const isSubInvoice = kind === "invoice" && project.pricingType === "subscription";
  if (kind === "invoice" && paymentId && !isSubInvoice) {
    payment = await Payment.findById(oid(paymentId));
    if (!payment || String(payment.project) !== String(project._id)) throw createHttpError(404, "Payment not found on this project.");
    if (payment.status !== "pending") throw createHttpError(409, "An invoice can only be raised for a pending payment request.");
    // a billing period paid in parts has several payment records but gets only one invoice
    const sameCharge = payment.periodStart
      ? await Payment.find({ project: project._id, periodStart: payment.periodStart }).distinct("_id")
      : [payment._id];
    if (await Document.exists({ kind: "invoice", payment: { $in: sameCharge } }))
      throw createHttpError(409, payment.periodStart ? "An invoice already exists for this billing period." : "An invoice already exists for this payment.");
  }
  const issueDate = rest.issueDate;
  if (kind === "invoice") {
    rest.bank = { ...(await savedBank(rest.bank?.accountId)), show: rest.bank?.show ?? false };
    rest.showQr = rest.showQr ?? true; // invoices carry the payment QR unless switched off
  }
  else {
    delete rest.bank;
    delete rest.showQr;
    if (project) rest.pricingType = project.pricingType; // an existing project decides it
  }
  if (kind !== "quotation") delete rest.pricingType;
  // a one-time project's invoice made by hand (not its advance, balance or a payment request) is for something else:
  // it shows no project total and doesn't count against the project price
  if (kind === "invoice" && project.pricingType === "one_time" && !payment && rest.part !== "advance" && rest.part !== "remaining") rest.part = "extra";
  else if (rest.part === "extra") rest.part = null;
  if (kind === "invoice" && project.pricingType === "one_time") {
    rest.advanceReceived = 0; // payments already received are shown above the invoice amount, never deducted from it
    if (rest.part === "extra") {
      if (invoiceDue(rest) < 1) throw createHttpError(422, "The invoice amount must be at least ₹1.");
      Object.assign(rest, { projectTotal: null, paidBefore: 0 });
    } else Object.assign(rest, await checkOneTime(project, rest));
  }
  if (isSubInvoice) {
    if (!(project.subscription?.amount > 0)) throw createHttpError(422, "Add the subscription amount on the project first (Edit project).");
    rest.advanceReceived = 0;
    if (invoiceDue(rest) < 1) throw createHttpError(422, "The invoice total must be at least ₹1.");
    await requireFirstPeriod(project, rest);
  }
  const doc = await Document.create({
    ...rest,
    kind,
    number: await makeNumber(kind, issueDate),
    status: "sent",
    project: project?._id ?? null,
    client: client._id,
    payment: payment?._id ?? null,
    advanceReceived: kind === "invoice" ? rest.advanceReceived : 0,
    createdBy: req.user._id,
  }).catch((e) => duplicate(e, "An invoice already exists for this payment."));
  if (isSubInvoice) await linkCharges(doc, project);
  ok(res, doc, `${kind === "invoice" ? "Invoice" : "Quotation"} saved.`, 201);
};

export const updateDocument = async (req, res) => {
  const doc = await Document.findById(oid(req.params.id));
  if (!doc) throw createHttpError(404, "Document not found.");
  if (doc.kind === "receipt") throw createHttpError(409, "Receipts can't be edited.");
  if (doc.kind === "invoice" && doc.status === "paid") throw createHttpError(409, "A paid invoice can't be edited. Undo the payment first.");
  const { status, bank, projectTotal, paidBefore, part, ...body } = req.body; // status changes go through /status; part is set on create
  if (doc.kind === "invoice" && bank) {
    // an invoice keeps the details it was issued with, unless another saved account is chosen;
    // older ones without any take the default account
    const own = BANK_KEYS.some((k) => doc.bank?.[k]);
    const switched = bank.accountId && String(bank.accountId) !== String(doc.bank?.accountId ?? "");
    const details = own && !switched
      ? { accountId: doc.bank.accountId ?? null, ...Object.fromEntries(BANK_KEYS.map((k) => [k, doc.bank[k]])) }
      : await savedBank(bank.accountId);
    body.bank = { ...details, show: bank.show };
  }
  if (doc.kind !== "quotation" || doc.project) delete body.pricingType;
  const project = doc.kind === "invoice" ? await Project.findById(doc.project) : null;
  if (project?.pricingType === "one_time" && doc.part === "extra") {
    if (invoiceDue({ ...doc.toObject(), ...body }) < 1) throw createHttpError(422, "The invoice amount must be at least ₹1.");
  } else if (project?.pricingType === "one_time") await checkOneTime(project, { ...doc.toObject(), ...body }, doc);
  if (project?.pricingType !== "subscription") {
    doc.set(body);
    await doc.save();
    if (doc.kind === "invoice") await syncRequest(doc);
  } else {
    body.advanceReceived = 0;
    const next = { ...doc.toObject(), ...body };
    if (await changesMoney(doc, next)) throw createHttpError(409, "Money has already been received on this invoice, so its amount can't be changed.");
    if ((await recordsOf(doc)).some((p) => p.status === "received")) {
      doc.set(body);
      await doc.save();
    } else {
      if (invoiceDue(next) < 1) throw createHttpError(422, "The invoice total must be at least ₹1.");
      await requireFirstPeriod(project, next, doc._id);
      const had = (await recordsOf(doc)).filter((p) => p.type === "subscription").map((p) => p._id);
      await releaseCharges(doc);
      doc.set(body);
      await doc.save();
      await linkCharges(doc, project, had);
    }
  }
  ok(res, doc, "Saved.");
};

export const setDocumentStatus = async (req, res) => {
  const allowed = {
    quotation: ["draft", "sent", "approved", "rejected"],
    invoice: ["draft", "sent"], // paid / partially paid is set automatically when a payment is confirmed
    receipt: ["issued"],
  };
  const doc = await Document.findById(oid(req.params.id));
  if (!doc) throw createHttpError(404, "Document not found.");
  if (!allowed[doc.kind].includes(req.body.status)) throw createHttpError(422, "Invalid status.");
  doc.status = req.body.status;
  await doc.save();
  ok(res, doc, "Status updated.");
};

export const deleteDocument = async (req, res) => {
  const doc = await Document.findById(oid(req.params.id));
  if (!doc) throw createHttpError(404, "Document not found.");
  if (doc.kind === "receipt") throw createHttpError(409, "Issued receipts can't be deleted.");
  if (doc.kind === "invoice" && doc.status === "paid") throw createHttpError(409, "A paid invoice can't be deleted. Undo the payment first.");
  if (doc.kind === "invoice" && (await Project.findById(doc.project))?.pricingType === "subscription") await releaseCharges(doc);
  await doc.deleteOne();
  ok(res, doc, "Deleted.");
};

// POST /documents/:id/convert — quotation → invoice (once)
export const convertQuotation = async (req, res) => {
  const q = await Document.findById(oid(req.params.id));
  if (!q || q.kind !== "quotation") throw createHttpError(404, "Quotation not found.");
  const existing = await Document.findOne({ sourceQuotation: q._id });
  if (existing) return ok(res, existing, "Already converted.");
  if (!q.project) throw createHttpError(409, "Create the project from this quotation first.");
  const project = await Project.findById(q.project);
  if (project?.pricingType === "subscription")
    throw createHttpError(409, "For a subscription, use Create invoice on the project page.");
  // never invoice the full value again once part of it is received or invoiced: bill only what is left
  const { total, received, remaining } = await oneTimeBalance(project);
  if (remaining < 1) throw createHttpError(409, "Nothing is left to invoice on this project: everything is already received or invoiced.");
  const lines = q.items.map(({ title, description, qty, rate }) => ({ title, description, qty, rate }));
  const quoted = invoiceDue({ items: lines, taxPercent: q.taxPercent });
  const items = quoted > remaining
    ? [{ title: serviceTitle(project.services, project.name), description: received > 0 ? "Remaining project payment" : "", qty: 1, rate: remaining }]
    : lines;
  const issueDate = new Date();
  const due = new Date(issueDate);
  due.setDate(due.getDate() + 7);
  const invoice = await Document.create({
    ...q.toObject({ depopulate: true }),
    _id: undefined,
    createdAt: undefined,
    updatedAt: undefined,
    kind: "invoice",
    number: await makeNumber("invoice", issueDate),
    status: "sent",
    showQr: true,
    bank: await savedBank().then((b) => ({ ...b, show: !!(b.accountNumber || b.upi || b.ifsc) })),
    issueDate,
    dueDate: due,
    items,
    taxPercent: quoted > remaining ? 0 : q.taxPercent,
    advanceReceived: 0,
    projectTotal: total,
    paidBefore: received,
    payment: null,
    sourceQuotation: q._id,
    thankYou: "Thank you for the business!",
    terms: "",
    createdBy: req.user._id,
  }).catch((e) => duplicate(e, "This quotation was already converted."));
  ok(res, invoice, "Invoice created from quotation.", 201);
};


// Builds (or returns the existing) receipt for a payment that is already confirmed as received.
const issueReceipt = async (payment, userId, whole = {}) => {
  const existing = await Document.findOne({ kind: "receipt", $or: [{ payment: payment._id }, { covers: payment._id }] });
  if (existing) return { doc: existing, created: false };

  const [project, client, biz] = await Promise.all([
    Project.findById(payment.project),
    Client.findById(payment.client),
    loadSettings(),
  ]);
  const issueDate = payment.receivedDate || new Date();
  const service = serviceTitle(project.services, project.name);
  const paidEarlier = payment.type === "final" && await Payment.exists({ project: project._id, status: "received", type: { $ne: "extra" }, _id: { $ne: payment._id } });
  const label = {
    advance: "Advance payment for your project",
    partial: "Part payment for your project",
    final: paidEarlier ? "Final payment for your project" : "Full payment for your project",
    subscription: "Subscription payment",
    extra: "Payment for services",
  }[payment.type];

  const doc = await Document.create({
    kind: "receipt",
    number: await makeNumber("receipt", issueDate),
    status: "issued",
    project: project._id,
    client: client._id,
    payment: payment._id,
    issueDate,
    billedTo: { name: project.businessName || client.name, address: client.address, phone: client.phone, email: client.email },
    from: { name: biz.businessName, address: biz.address, phone: biz.phone, email: biz.email, website: biz.website },
    covers: whole.covers ?? [],
    items: whole.items ?? [{
      title: service,
      description: payment.type === "subscription" ? subscriptionLine(project.subscription?.frequency, payment.periodStart ?? issueDate, payment.periodEnd ?? issueDate) : label,
      qty: 1,
      rate: whole.amount ?? payment.amount,
    }],
    taxPercent: 0,
    thankYou: "Thank you for your payment!",
    terms: "",
    paymentInfo: { method: payment.method, reference: payment.reference, receivedDate: payment.receivedDate },
    createdBy: userId,
  }).catch(async (e) => {
    if (e.code === 11000) return Document.findOne({ kind: "receipt", payment: payment._id });
    throw e;
  });
  return { doc, created: true };
};

// POST /documents/:id/project — the client said yes: turn the quotation into a project
// (client, business, services and price come from the quotation; a lead becomes a client).
export const projectFromQuotation = async (req, res) => {
  const q = await Document.findById(oid(req.params.id));
  if (!q || q.kind !== "quotation") throw createHttpError(404, "Quotation not found.");
  if (q.project) {
    if (q.status !== "approved") await Document.updateOne({ _id: q._id }, { status: "approved" });
    return ok(res, await Project.findById(q.project), "Quotation approved.");
  }

  const client = await Client.findById(q.client);
  if (!client) throw createHttpError(404, "Client not found.");
  const services = [...new Set(q.items.map((i) => i.title.trim()).filter(Boolean))];
  const subtotal = q.items.reduce((sum, i) => sum + i.qty * i.rate, 0);
  const business = q.billedTo?.name && q.billedTo.name !== client.name ? q.billedTo.name : "";
  let pricing = { pricingType: "one_time", oneTime: { totalPrice: Math.round(subtotal * 100) / 100, advanceAmount: 0 } };
  if (q.pricingType === "subscription") {
    // the amount is written on the project form, which opens next
    pricing = { pricingType: "subscription", subscription: { amount: null, frequency: "monthly" } };
  }
  const project = await Project.create({
    client: client._id,
    name: [business || client.name, services.join(", ")].filter(Boolean).join(" – ") || "Project",
    businessName: business,
    services,
    status: "awaiting_payment",
    ...pricing,
    createdBy: req.user._id,
  });
  if (client.type === "lead") await Client.updateOne({ _id: client._id }, { type: "client", nextFollowUpDate: null, followUpNote: "" });
  q.project = project._id;
  q.status = "approved";
  await q.save();
  ok(res, project, "Project created.", 201);
};

// POST /documents/receipts — ONLY for a payment that has been confirmed as received
export const createReceipt = async (req, res) => {
  const payment = await Payment.findById(oid(req.body.payment));
  if (!payment) throw createHttpError(404, "Payment not found.");
  if (payment.status !== "received")
    throw createHttpError(409, "A receipt can only be issued after the payment is confirmed as received.");
  const { doc, created } = await issueReceipt(payment, req.user._id);
  ok(res, doc, created ? "Receipt issued." : "Receipt already issued.", created ? 201 : 200);
};

/** Records the money on a subscription invoice and issues one receipt for it. Settled invoices return their receipt. */
const subscriptionReceipt = async (req, res, inv, project) => {
  const { method, reference, receivedDate, amount } = req.body;
  const fields = { method, reference: reference || "", receivedDate: receivedDate ?? new Date(), confirmedBy: req.user._id, confirmedAt: new Date() };
  const { paid, records } = await receiveOnInvoice(inv, project, fields, amount);
  if (!paid.length) {
    const last = records.filter((p) => p.status === "received").sort((a, b) => b.confirmedAt - a.confirmedAt)[0];
    if (!last) throw createHttpError(422, "This invoice has nothing due.");
    const { doc } = await issueReceipt(last, req.user._id);
    return ok(res, doc, "Receipt ready.");
  }
  await afterSubscriptionPayment(project);
  const total = Math.round(paid.reduce((s, p) => s + p.amount, 0) * 100) / 100;
  // paid in full in one go: the receipt lists the invoice's lines
  const whole = total === invoiceDue(inv) && !inv.taxPercent;
  const { doc } = await issueReceipt(paid[0], req.user._id, {
    amount: total,
    covers: paid.map((p) => p._id),
    items: whole
      ? inv.items.map(({ title, description, qty, rate }) => ({ title, description, qty, rate }))
      : [{ title: `Payment against ${inv.number}`, description: "", qty: 1, rate: total }],
  });
  ok(res, doc, "Payment received. Receipt issued.", 201);
};

// POST /documents/:id/revert-payment — the latest payment on this invoice was recorded by mistake
export const revertPayment = async (req, res) => {
  const inv = await Document.findById(oid(req.params.id));
  if (!inv || inv.kind !== "invoice") throw createHttpError(404, "Invoice not found.");
  const project = await Project.findById(inv.project);
  if (!project) throw createHttpError(404, "Project not found.");
  await revertLastPayment(inv, project);
  ok(res, inv, "Payment undone.");
};

// POST /documents/:id/receipt — from the invoices list. Records that the invoice's money was received
// (method/date required the first time), marks the invoice paid and issues the receipt. Safe to call again:
// an invoice that already has a receipt just returns it.
export const receiptForInvoice = async (req, res) => {
  const inv = await Document.findById(oid(req.params.id));
  if (!inv || inv.kind !== "invoice") throw createHttpError(404, "Invoice not found.");

  const { method, reference, receivedDate } = req.body;
  const owner = await Project.findById(inv.project);
  if (owner?.pricingType === "subscription") return subscriptionReceipt(req, res, inv, owner);
  let payment = inv.payment ? await Payment.findById(inv.payment) : null;
  if (payment?.status === "received") {
    const { doc } = await issueReceipt(payment, req.user._id);
    return ok(res, doc, "Receipt ready.");
  }

  if (!method) throw createHttpError(422, "Select how the money was received.");

  const project = await Project.findById(inv.project);
  const amount = invoiceDue(inv);
  if (amount < 1) throw createHttpError(422, "This invoice has nothing due.");

  const extra = inv.part === "extra";
  const received = (await Payment.find({ project: project._id, status: "received", type: { $ne: "extra" } }).select("amount")).reduce((sum, p) => sum + p.amount, 0);
  if (project.pricingType === "one_time" && !extra) {
    const remaining = Math.round(((project.oneTime?.totalPrice ?? 0) - received) * 100) / 100;
    if (amount > remaining) throw createHttpError(422, `Amount exceeds the remaining balance (${inr(remaining)}).`);
  }

  const fields = { method, reference: reference || "", receivedDate: receivedDate ?? new Date(), confirmedBy: req.user._id, confirmedAt: new Date() };
  if (payment) {
    payment = await receivePayment(payment, project, fields);
  } else {
    const hasAdvance = await Payment.exists({ project: project._id, type: "advance", status: { $ne: "cancelled" } });
    const type = extra ? "extra" : inv.part === "advance" && !hasAdvance ? "advance" : received + amount >= (project.oneTime?.totalPrice ?? 0) ? "final" : "partial";
    payment = await Payment.create({ project: project._id, client: project.client, amount, type, ...fields, status: "received", createdBy: req.user._id })
      .catch((e) => { if (e.code === 11000) throw createHttpError(409, "That transaction reference is already recorded on this project."); throw e; });
    inv.payment = payment._id;
  }
  inv.status = "paid";
  await inv.save();
  // a receipt for extra work lists what that invoice was for, not the project
  const items = inv.items.map(({ title, description, qty, rate }) => ({ title, description, qty, rate }));
  const whole = extra ? { items: inv.taxPercent ? [{ title: items.map((i) => i.title).join(", "), description: "", qty: 1, rate: amount }] : items } : {};
  const { doc } = await issueReceipt(payment, req.user._id, whole);
  ok(res, doc, "Receipt issued.", 201);
};
