export type Pagination = {
  total: number; page: number; limit: number; totalPages: number; hasNextPage: boolean; hasPrevPage: boolean;
};

export type ClientType = "lead" | "client";
export type ActivityType = "call" | "message" | "email" | "meeting" | "quotation" | "note";
export interface LeadActivity { _id: string; type: ActivityType; note: string; date: string; nextFollowUp?: string | null }
export const ACTIVITY_LABEL: Record<ActivityType, string> = {
  call: "Call", message: "Message / WhatsApp", email: "Email", meeting: "Meeting", quotation: "Quotation sent", note: "Note",
};
export interface Client {
  _id: string;
  type: ClientType;
  name: string;
  company?: string; // legacy; the business now lives on the project
  email: string;
  phone: string;
  address: string;
  notes: string;
  nextFollowUpDate: string | null;
  followUpNote: string;
  activities?: LeadActivity[];
  createdAt: string;
}

export type ProjectStatus = "awaiting_approval" | "awaiting_payment" | "ongoing" | "on_hold" | "completed" | "cancelled";
export type PricingType = "one_time" | "subscription";
export type Frequency = "monthly" | "quarterly" | "yearly";

export const PRICING_LABEL: Record<PricingType, string> = { one_time: "One-time", subscription: "Subscription" };

export interface ProjectFinance {
  agreed: number; received: number; pendingRequested: number; remaining: number;
  paymentStatus: "unpaid" | "partial" | "paid" | "recurring" | "due" | "overdue";
}
export interface Project {
  _id: string;
  client: Pick<Client, "_id" | "name"> & Partial<Client>;
  name: string;
  businessName?: string;
  services?: string[];
  description: string;
  status: ProjectStatus;
  startDate: string | null;
  deadline: string | null;
  pricingType: PricingType;
  oneTime?: { totalPrice: number | null; advanceAmount: number };
  subscription?: { amount: number | null; frequency: Frequency | null; startDate: string | null; nextPaymentDate: string | null; stoppedAt?: string | null };
  finance?: ProjectFinance;
  invoiceParts?: { advance?: string; remaining?: string }; // ids of the 50% / balance invoices already made
  createdAt: string;
}

export type PaymentType = "advance" | "partial" | "final" | "subscription" | "extra";
export type PaymentMethod = "upi" | "bank_transfer" | "cash" | "cheque" | "card" | "other";
export interface Payment {
  _id: string;
  project: { _id: string; name: string; pricingType?: PricingType } | string;
  client: { _id: string; name: string; company?: string } | string;
  amount: number;
  type: PaymentType;
  status: "pending" | "received" | "cancelled";
  dueDate: string | null;
  receivedDate: string | null;
  periodStart?: string | null; // subscription billing period
  periodEnd?: string | null;
  invoice?: string | null; // the subscription invoice collecting it
  isPeriodCharge?: boolean;
  method: PaymentMethod | null;
  reference: string;
  note: string;
  createdAt: string;
}

export type DocKind = "quotation" | "invoice" | "receipt";
export interface Party { name: string; address: string; phone: string; email: string; website?: string }
export interface LineItem { _id?: string; title: string; description: string; qty: number; rate: number }
export interface Settlement {
  invoiceNumber: string; items: LineItem[]; taxPercent: number;
  total: number; paidBefore: number; received: number; balance: number;
  projectTotal?: number | null; projectPaidBefore?: number; // one-time projects: where the whole project stood
}
export interface DocumentRecord {
  _id: string;
  kind: DocKind;
  number: string;
  status: string;
  project: { _id: string; name: string; pricingType?: PricingType } | string | null; // empty while a quotation is waiting for the client's yes
  client: { _id: string; name: string; company?: string } | string;
  payment: string | null;
  sourceQuotation: string | null;
  pricingType?: PricingType | null; // quotations
  part?: "advance" | "remaining" | "extra" | null; // invoices made as the advance / balance; extra = made by hand for something else
  covers?: string[]; // receipts: payments acknowledged
  settlement?: Settlement | null; // receipts made against an invoice
  issueDate: string;
  dueDate: string | null;
  billedTo: Party;
  from: Party;
  items: LineItem[];
  taxPercent: number;
  advanceReceived: number; // older invoices: deducted from the total
  projectTotal?: number | null; // one-time invoices: project value when raised
  paidBefore?: number; // one-time invoices: payments received before this invoice
  thankYou: string;
  terms: string;
  bank?: BankDetails & { show: boolean };
  showQr?: boolean;
  paymentInfo?: { method?: string; reference?: string; receivedDate?: string };
  createdAt: string;
}

export interface Task {
  _id: string;
  project: { _id: string; name: string } | string;
  title: string;
  notes: string;
  assignee: "OWNER" | "DESIGNER";
  assignedTo?: { _id: string; username: string; role: "OWNER" | "DESIGNER" } | null; // the team member
  dueDate: string | null;
  status: "pending" | "completed";
}

export interface DeviceSession {
  _id: string;
  user: { _id: string; username: string; email: string; role: "OWNER" | "DESIGNER" };
  userAgent: string;
  ip: string;
  createdAt: string;
  lastSeenAt: string;
  current: boolean; // the device you are using now
}

export interface TeamMember { _id: string; username: string; email: string; role: "OWNER" | "DESIGNER" }

// ── labels ──────────────────────────────────────────────────────────────────
export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  awaiting_approval: "Awaiting Approval",
  awaiting_payment: "Awaiting Payment",
  ongoing: "Ongoing",
  on_hold: "On Hold",
  completed: "Completed",
  cancelled: "Cancelled",
};
export const PAYMENT_TYPE_LABEL: Record<PaymentType, string> = {
  advance: "Advance", partial: "Partial", final: "Final balance", subscription: "Subscription", extra: "Services",
};
export const METHOD_LABEL: Record<PaymentMethod, string> = {
  upi: "UPI", bank_transfer: "Bank transfer", cash: "Cash", cheque: "Cheque", card: "Card", other: "Other",
};
export const KIND_LABEL: Record<DocKind, string> = { quotation: "Quotation", invoice: "Invoice", receipt: "Receipt" };
export const KIND_PATH = { quotation: "/dashboard/quotations", invoice: "/dashboard/invoices" } as const;

// ── helpers ─────────────────────────────────────────────────────────────────
export function calcTotals(d: Pick<DocumentRecord, "items" | "taxPercent" | "advanceReceived" | "kind">) {
  const subtotal = d.items.reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.rate) || 0), 0);
  const tax = (subtotal * (Number(d.taxPercent) || 0)) / 100;
  const total = subtotal + tax;
  const advance = d.kind === "invoice" ? Number(d.advanceReceived) || 0 : 0;
  return { subtotal, tax, total, advance, due: Math.max(total - advance, 0) };
}

/** ["Website Development", "App Development"] → "Website & App Development". */
export function serviceTitle(services: string[] | undefined, fallback = "") {
  const list = (services ?? []).map((s) => s.trim()).filter(Boolean);
  if (!list.length) return fallback;
  if (list.length === 1) return list[0];
  const words = list.map((s) => s.split(/\s+/));
  const last = words[0][words[0].length - 1];
  const shared = words.every((w) => w.length > 1 && w[w.length - 1].toLowerCase() === last.toLowerCase());
  if (!shared) return list.join(", ");
  const heads = words.map((w) => w.slice(0, -1).join(" "));
  return `${heads.slice(0, -1).join(", ")} & ${heads[heads.length - 1]} ${last}`;
}

/** ₹4,000 · ₹1,25,000 · ₹4,500.50 — Indian grouping, paise only when there are any. */
export const formatINR = (n: number | null | undefined) => {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  const d = Number.isInteger(v) ? 0 : 2;
  return (v < 0 ? "-₹" : "₹") + Math.abs(v).toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });
};

export const formatDate = (iso?: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) + ", " + d.getFullYear();
};

const monthOf = (d: Date, long?: boolean) => d.toLocaleDateString("en-GB", { month: long ? "long" : "short", year: "numeric", timeZone: "UTC" });
/** The month a billing period is for: "December 2026", or "Dec 2026 – Feb 2027" when it spans several. */
export const periodMonth = (p: Pick<Payment, "periodStart" | "periodEnd">) => {
  if (!p.periodStart) return "";
  const s = new Date(p.periodStart), e = new Date(p.periodEnd ?? p.periodStart);
  // a one-month period (7 Dec – 6 Jan) is for its first month: "December 2026"
  const after = new Date(e.getTime() + 86_400_000);
  const months = (after.getUTCFullYear() - s.getUTCFullYear()) * 12 + after.getUTCMonth() - s.getUTCMonth();
  return months <= 1 ? monthOf(s, true) : `${monthOf(s)} – ${monthOf(new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + months - 1)))}`; // Dec 7 – Mar 6: Dec – Feb
};

export const periodLabel = (p: Pick<Payment, "periodStart" | "periodEnd">) =>
  p.periodStart ? `${formatDate(p.periodStart)} to ${formatDate(p.periodEnd)}` : "";

/** A pending request whose due day has passed. */
export const isOverdue = (p: Pick<Payment, "status" | "dueDate">) =>
  p.status === "pending" && !!p.dueDate && toInputDate(p.dueDate) < toInputDate(new Date().toISOString());

/** yyyy-mm-dd for <input type="date"> (local day, not UTC-shifted) */
export const toInputDate = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const nameOf = (v: { name: string } | string | undefined | null) =>
  !v ? "—" : typeof v === "string" ? v : v.name;
export const idOf = (v: { _id: string } | string) => (typeof v === "string" ? v : v._id);

/** Quotations/invoices open in the editor, receipts in the read-only viewer. */
export const docPath = (d: Pick<DocumentRecord, "_id" | "kind">) =>
  d.kind === "receipt" ? `/dashboard/receipts/${d._id}` : `${KIND_PATH[d.kind]}/${d._id}/edit`;

/** Leads and clients share one section and one detail page. */
export const clientPath = (c: { _id: string; type?: ClientType }) => `/dashboard/clients/${c._id}`;

export const SERVICE_OPTIONS = [
  "Website Development", "Website Redesign", "App Development", "Custom Software",
  "Logo & Branding", "Business Email Setup Cost (Optional)",
];

/** Quotation/invoice line suggestions: the project services plus a few that are only billed, never a project. */
export const DOCUMENT_SERVICE_OPTIONS = [...SERVICE_OPTIONS, "Domain", "Hosting"];

/** Printed at the bottom of invoices. */
export interface BankDetails { accountId?: string | null; accountName: string; accountNumber: string; ifsc: string; branch: string; upi: string }
export interface BankAccount { _id?: string; label: string; accountName: string; accountNumber: string; ifsc: string; branch: string; upi: string; isDefault: boolean }
export const blankBankAccount = (isDefault: boolean): BankAccount => ({ label: "", accountName: "", accountNumber: "", ifsc: "", branch: "", upi: "", isDefault });

export interface BusinessSettings {
  businessName: string; address: string; phone: string; email: string; website: string;
  bankAccounts: BankAccount[];
  bankAccountName: string; bankAccountNumber: string; bankIfsc: string; bankBranch: string; bankUpi: string;
  taxPercent: number; invoiceDueDays: number; quotationValidDays: number;
  invoiceThankYou: string; invoiceTerms: string; quotationThankYou: string; quotationTerms: string; quotationSubscriptionTerms: string;
}

/**
 * The lines a new subscription invoice starts with: the approved quotation's services on the first one,
 * then the subscription amount for the period that is waiting. All of them can be edited.
 */
export function subscriptionLines({ project: p, payments, documents }: { project: Project; payments: Payment[]; documents: DocumentRecord[] }, today = new Date().toISOString()): LineItem[] {
  const invoices = documents.filter((d) => d.kind === "invoice");
  const quoted = documents.filter((d) => d.kind === "quotation" && d.status === "approved").flatMap((d) => d.items);
  // the line says only which month it is for; before billing starts that is the invoice's own month
  const freq = p.subscription?.frequency ?? "monthly";
  const line = (month: string) => `${freq[0].toUpperCase()}${freq.slice(1)} subscription (${month})`;
  const thisMonth = line(periodMonth({ periodStart: today, periodEnd: today }));
  if (!invoices.length && quoted.length) return quoted.map(({ title, qty, rate }) => ({ title, description: thisMonth, qty, rate }));
  const next = payments
    .filter((x) => x.type === "subscription" && x.status === "pending" && !isInvoiced(x, payments, invoices))
    .sort((a, b) => (a.periodStart ?? "").localeCompare(b.periodStart ?? ""))[0];
  if (!next && (invoices.length || p.subscription?.startDate)) return [];
  // the client sees what they pay for: the service as the line, the subscription and its dates under it
  const plan = next?.periodStart ? line(periodMonth(next)) : thisMonth;
  const title = p.services?.length ? p.services.join(", ") : p.name;
  return [{ title, description: plan, qty: 1, rate: next?.amount ?? p.subscription?.amount ?? 0 }];
}

/** The invoice collecting a payment (older invoices point at one payment of the period). */
export function isInvoiced(pay: Payment, payments: Payment[], invoices: DocumentRecord[]) {
  const ids = pay.periodStart ? payments.filter((x) => x.periodStart === pay.periodStart).map((x) => x._id) : [pay._id];
  return !!pay.invoice || invoices.some((d) => !!d.payment && ids.includes(d.payment));
}
