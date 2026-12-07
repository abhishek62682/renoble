import createHttpError from "http-errors";
import mongoose from "mongoose";
import Payment from "../model/payment-model.js";
import Project from "../model/project-model.js";
import { monthsIn, today } from "./billing.js";

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const oid = (id) => {
  if (!mongoose.isValidObjectId(id)) throw createHttpError(400, "Invalid id.");
  return id;
};

export const isOwner = (req) => req.user?.role === "OWNER";

export const ok = (res, data, message = "OK", status = 200, extra = {}) =>
  res.status(status).json({ success: true, message, data, ...extra });

export const parsePaging = (req, max = 100) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(max, Math.max(1, parseInt(req.query.limit) || 10));
  return { page, limit, skip: (page - 1) * limit };
};

export const paginationMeta = (total, page, limit) => {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return { total, page, limit, totalPages, hasNextPage: page < totalPages, hasPrevPage: page > 1 };
};

/** Money summary for a single project. Progress status and payment status stay separate. */
export const buildFinance = (project, payments) => {
  const received = round2(payments.filter((p) => p.status === "received").reduce((s, p) => s + p.amount, 0));
  const pendingRequested = round2(payments.filter((p) => p.status === "pending").reduce((s, p) => s + p.amount, 0));

  if (project.pricingType === "one_time") {
    const agreed = round2(project.oneTime?.totalPrice || 0);
    // money for extra work (type "extra") doesn't pay off the project price
    const forProject = round2(payments.filter((p) => p.status === "received" && p.type !== "extra").reduce((s, p) => s + p.amount, 0));
    const remaining = round2(Math.max(agreed - forProject, 0));
    const paymentStatus = forProject <= 0 ? "unpaid" : remaining <= 0 ? "paid" : "partial";
    return { agreed, received, pendingRequested, remaining, paymentStatus };
  }
  // subscription: recurring, so "agreed" is the per-cycle amount
  const open = payments.filter((p) => p.status === "pending");
  const day = today();
  const paymentStatus = open.some((p) => p.dueDate && p.dueDate < day)
    ? "overdue"
    : open.some((p) => !p.isPeriodCharge && p.periodStart) ? "partial" : open.length ? "due" : "recurring";
  return {
    agreed: round2(project.subscription?.amount || 0),
    received,
    pendingRequested,
    remaining: pendingRequested,
    paymentStatus,
  };
};

/** Strip money details for users who are not the owner (designer). */
export const publicProject = (project, finance, req) => {
  const obj = project.toObject ? project.toObject() : project;
  if (isOwner(req)) return { ...obj, finance };
  delete obj.oneTime;
  delete obj.subscription;
  return obj;
};

/** Cross-project money totals used by dashboard and reports. */
export const financeTotals = async () => {
  const [projects, payments] = await Promise.all([
    Project.find({ status: { $ne: "cancelled" } }).select("pricingType oneTime subscription"),
    Payment.find({ status: { $in: ["received", "pending"] } }).select("project amount status type dueDate periodStart isPeriodCharge"),
  ]);
  const byProject = new Map();
  for (const p of payments) {
    const k = String(p.project);
    if (!byProject.has(k)) byProject.set(k, []);
    byProject.get(k).push(p);
  }

  let projectValue = 0;
  let recurringPerMonth = 0;
  let pendingAmount = 0;
  for (const pr of projects) {
    const f = buildFinance(pr, byProject.get(String(pr._id)) || []);
    if (pr.pricingType === "one_time") {
      projectValue += f.agreed;
      pendingAmount += f.remaining;
    } else {
      const div = monthsIn(pr.subscription?.frequency);
      if (!pr.subscription?.stoppedAt) recurringPerMonth += f.agreed / div; // stopped subscriptions bring no more money
      pendingAmount += f.pendingRequested; // but what was already requested is still owed
    }
  }
  const receivedAmount = payments.filter((p) => p.status === "received").reduce((s, p) => s + p.amount, 0);
  return {
    projectValue: round2(projectValue),
    recurringPerMonth: round2(recurringPerMonth),
    receivedAmount: round2(receivedAmount),
    pendingAmount: round2(pendingAmount),
  };
};
