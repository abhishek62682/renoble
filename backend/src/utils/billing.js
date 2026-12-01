/**
 * Subscription billing. Every billing period is its own Payment record:
 * "pending" until the money is confirmed, and the project's nextPaymentDate is derived from those records.
 * All billing dates are calendar days stored as UTC midnight.
 */
import createHttpError from "http-errors";
import Payment from "../model/payment-model.js";
import Project from "../model/project-model.js";
import Document from "../model/document-model.js";

const DAY = 86_400_000;
const LEAD_DAYS = 7; // a period's request appears this many days before it is due
const MAX_PERIODS = 240;
const NOT_STARTED = ["awaiting_approval", "awaiting_payment"];
const CLOSED = ["completed", "cancelled"];

const dayOf = (d) => {
  const x = new Date(d);
  return new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()));
};

/** Today's calendar date in India (UTC+5:30), whatever the server's timezone is. */
export const today = () => dayOf(Date.now() + 5.5 * 3_600_000);

export const monthsIn = (frequency) => (frequency === "yearly" ? 12 : frequency === "quarterly" ? 3 : 1);

/** Adds months, keeping the day of month; shorter months use their last day (31 Jan + 1 = 28/29 Feb). */
export const addMonths = (date, months) => {
  const d = dayOf(date);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), lastDay)));
};

/** The k-th period counted from the anchor date. Counting from the anchor means the billing day never drifts. */
export const periodAt = (anchor, frequency, k) => {
  const step = monthsIn(frequency);
  return { start: addMonths(anchor, k * step), end: new Date(addMonths(anchor, (k + 1) * step).getTime() - DAY) };
};

/** Creates any billing periods that are due and refreshes nextPaymentDate. Safe to run repeatedly. */
export const syncSubscription = async (project) => {
  const sub = project.subscription;
  if (project.pricingType !== "subscription" || !(sub?.amount > 0) || !sub.frequency) return;

  // Subscriptions saved before period billing: bill from today onwards only, on their existing billing day.
  if (!sub.anchorDate) {
    const anchor = sub.nextPaymentDate || sub.startDate;
    if (!anchor) return;
    sub.anchorDate = dayOf(anchor);
    sub.billingFrom = today();
    sub.firstUpfront = false;
  }

  const records = await Payment.find({ project: project._id, type: "subscription" });
  const charged = new Set(records.filter((p) => p.isPeriodCharge).map((p) => p.periodStart.getTime()));
  const notStarted = NOT_STARTED.includes(project.status) && !records.some((p) => p.status === "received");
  const active = !sub.stoppedAt && !CLOSED.includes(project.status);
  const horizon = today().getTime() + LEAD_DAYS * DAY;
  let upcoming = null;
  let billed = 0;

  for (let k = 0; active && k < MAX_PERIODS; k++) {
    const { start, end } = periodAt(sub.anchorDate, sub.frequency, k);
    if (start < sub.billingFrom) continue;
    if (charged.has(start.getTime())) {
      billed++;
      continue;
    }
    // A client who has not started yet is only asked for the first period.
    const due = start.getTime() <= horizon || (k === 0 && sub.firstUpfront);
    if (!due || (notStarted && billed > 0)) {
      upcoming = start;
      break;
    }
    // A request made by hand for these dates already covers the period.
    const manual = records.find((p) => !p.periodStart && p.status !== "cancelled" && p.dueDate && p.dueDate >= start && p.dueDate <= end);
    if (manual) {
      manual.set({ periodStart: start, periodEnd: end, isPeriodCharge: true });
      await manual.save();
    } else {
      try {
        records.push(await Payment.create({
          project: project._id, client: project.client, amount: sub.amount, type: "subscription",
          periodStart: start, periodEnd: end, isPeriodCharge: true, dueDate: start, createdBy: project.createdBy,
        }));
      } catch (e) {
        if (e.code !== 11000) throw e; // created by a parallel run
      }
    }
    billed++;
  }

  const unpaid = records.filter((p) => p.status === "pending" && p.dueDate).map((p) => p.dueDate).sort((a, b) => a - b);
  sub.nextPaymentDate = unpaid[0] ?? upcoming;
  if (project.isModified()) await project.save();
};

export const syncAllSubscriptions = async () => {
  const projects = await Project.find({ pricingType: "subscription" });
  for (const project of projects) {
    await syncSubscription(project).catch((e) => console.error(`Billing failed for project ${project._id}:`, e));
  }
};

/** Unpaid requests that have no invoice yet, so they can still be changed. */
const unbilled = async (filter) => {
  const rows = await Payment.find({ ...filter, status: "pending" });
  const invoiced = await Document.find({ kind: "invoice", payment: { $in: rows.map((p) => p._id) } }).distinct("payment");
  const taken = new Set(invoiced.map(String));
  return rows.filter((p) => !taken.has(String(p._id)));
};

/** The subscription fields to save after the owner edits a project. */
export const editedSubscription = async (project, input) => {
  const old = project.pricingType === "subscription" ? project.subscription : null;
  const startDate = dayOf(input.startDate);
  const fresh = { anchorDate: startDate, billingFrom: startDate, firstUpfront: true, stoppedAt: null, nextPaymentDate: null };
  const rescheduled = old && (old.frequency !== input.frequency || !old.startDate || dayOf(old.startDate).getTime() !== startDate.getTime());

  if (old && !rescheduled) {
    // price change: periods that have not begun yet take the new amount, older ones stay as they were
    if (old.amount !== input.amount) {
      const rows = await unbilled({ project: project._id, isPeriodCharge: true, periodStart: { $gt: today() }, amount: old.amount });
      await Payment.updateMany({ _id: { $in: rows.map((p) => p._id) } }, { amount: input.amount });
    }
    const { anchorDate, billingFrom, firstUpfront, stoppedAt, nextPaymentDate } = old;
    return { amount: input.amount, frequency: input.frequency, startDate, anchorDate, billingFrom, firstUpfront, stoppedAt, nextPaymentDate };
  }

  if (old) {
    if (await Payment.exists({ project: project._id, type: "subscription", status: "received" }))
      throw createHttpError(409, "Billing start date and frequency can't be changed after a payment has been received.");
    await removeUnpaidPeriods(project._id);
  }
  return { amount: input.amount, frequency: input.frequency, ...fresh, startDate, stoppedAt: old?.stoppedAt ?? null };
};

/** Clears generated periods when the schedule is replaced. Only used while nothing has been received. */
export const removeUnpaidPeriods = async (projectId) => {
  const filter = { project: projectId, periodStart: { $ne: null } };
  const rows = await Payment.find({ ...filter, status: "pending" });
  const removable = await unbilled(filter);
  if (removable.length !== rows.length)
    throw createHttpError(409, "Delete the invoices for the unpaid periods before changing the billing schedule.");
  await Payment.deleteMany({ ...filter, status: { $ne: "received" } });
};

/** Stopping cancels periods that have not begun; anything already owed stays. Resuming bills from today. */
export const setStopped = async (project, stopped) => {
  const sub = project.subscription;
  if (stopped === !!sub.stoppedAt) return;
  if (stopped) {
    sub.stoppedAt = new Date();
    const rows = await Payment.find({ project: project._id, status: "pending", isPeriodCharge: true, periodStart: { $gt: today() } });
    await Payment.updateMany({ _id: { $in: rows.map((p) => p._id) } }, { status: "cancelled", autoCancelled: true });
  } else {
    sub.stoppedAt = null;
    if (sub.anchorDate) sub.billingFrom = today();
    await Payment.updateMany(
      { project: project._id, status: "cancelled", autoCancelled: true, periodStart: { $gte: today() } },
      { status: "pending", autoCancelled: false },
    );
  }
  await project.save();
};

/**
 * Marks a pending request as received. For a subscription a smaller amount is allowed:
 * the rest stays pending on the same period.
 */
export const receivePayment = async (existing, project, fields, amount) => {
  const isSub = project.pricingType === "subscription";
  const paid = amount ?? existing.amount;
  if (!isSub && paid !== existing.amount) throw createHttpError(422, "Confirm the full requested amount.");
  if (paid > existing.amount) throw createHttpError(422, "Amount is more than what is due.");

  // atomic: only flips if still pending, so double-clicks can't confirm twice
  const payment = await Payment.findOneAndUpdate(
    { _id: existing._id, status: "pending" },
    { ...fields, amount: paid, status: "received" },
    { new: true, runValidators: true },
  ).catch((e) => {
    if (e.code === 11000) throw createHttpError(409, "That transaction reference is already recorded on this project.");
    throw e;
  });
  if (!payment) throw createHttpError(409, "This payment was already updated.");

  const balance = Math.round((existing.amount - paid) * 100) / 100;
  if (balance > 0) {
    await Payment.create({
      project: existing.project, client: existing.client, amount: balance, type: existing.type,
      periodStart: existing.periodStart, periodEnd: existing.periodEnd, dueDate: existing.dueDate,
      note: "Balance after part payment", createdBy: fields.confirmedBy,
    });
  }
  return payment;
};

/** After money arrives on a subscription: the project starts, and the next period and date are updated. */
export const afterSubscriptionPayment = async (project) => {
  if (project.pricingType !== "subscription") return;
  if (NOT_STARTED.includes(project.status)) project.status = "ongoing";
  await syncSubscription(project);
  if (project.isModified()) await project.save();
};
