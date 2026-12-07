import { Schema, model } from "mongoose";

// a bank account money can be paid into; invoices print one of them (and a QR code from its UPI ID)
const bankAccountSchema = new Schema({
  label: { type: String, trim: true, default: "" },
  accountName: { type: String, trim: true, default: "" },
  accountNumber: { type: String, trim: true, default: "" },
  ifsc: { type: String, trim: true, uppercase: true, default: "" },
  branch: { type: String, trim: true, default: "" },
  upi: { type: String, trim: true, default: "" },
  isDefault: { type: Boolean, default: false },
});

// One document holding the business's own details and document defaults.
const settingsSchema = new Schema(
  {
    key: { type: String, default: "main", unique: true },
    businessName: { type: String, trim: true, default: "Renoble" },
    address: { type: String, trim: true, default: "" },
    phone: { type: String, trim: true, default: "" },
    email: { type: String, trim: true, default: "" },
    website: { type: String, trim: true, default: "renoble.agency" },
    bankAccounts: { type: [bankAccountSchema], default: [] },
    // older single bank account (moved into bankAccounts on first load)
    bankAccountName: { type: String, trim: true, default: "" },
    bankAccountNumber: { type: String, trim: true, default: "" },
    bankIfsc: { type: String, trim: true, uppercase: true, default: "" },
    bankBranch: { type: String, trim: true, default: "" },
    bankUpi: { type: String, trim: true, default: "" },
    taxPercent: { type: Number, min: 0, max: 100, default: 0 },
    invoiceDueDays: { type: Number, min: 0, max: 365, default: 7 },
    quotationValidDays: { type: Number, min: 0, max: 365, default: 15 },
    invoiceThankYou: { type: String, default: "Thank you for the business!" },
    invoiceTerms: { type: String, default: "" },
    quotationThankYou: { type: String, default: "Thank you for considering Renoble!" },
    quotationSubscriptionTerms: { type: String, default: "• Monthly recurring payment.\n• Minimum subscription period: 6 months.\n• Hosting and maintenance included throughout the subscription.\n• Payment is due at the beginning of each billing cycle." },
    quotationTerms: { type: String, default: "Payment: 50% advance to start work, remaining 50% on completion.\nIf any third-party service changes its price or policy, the extra cost is paid by the client." },
  },
  { timestamps: true }
);

const Settings = model("Settings", settingsSchema);

export const loadSettings = async () => {
  const s = (await Settings.findOne({ key: "main" })) ?? new Settings({ key: "main" });
  // the older single account becomes the first (default) one in the list
  if (!s.bankAccounts.length && (s.bankAccountNumber || s.bankUpi || s.bankIfsc)) {
    s.bankAccounts.push({ accountName: s.bankAccountName || s.businessName, accountNumber: s.bankAccountNumber, ifsc: s.bankIfsc, branch: s.bankBranch, upi: s.bankUpi, isDefault: true });
    if (!s.isNew) await s.save();
  }
  return s;
};

/** The account an invoice prints: the one asked for, else the default, else the first. Empty details when there is none. */
export const pickBank = (s, accountId) => {
  const list = s.bankAccounts ?? [];
  const a = (accountId && list.find((x) => String(x._id) === String(accountId))) || list.find((x) => x.isDefault) || list[0];
  if (!a) return { accountId: null, accountName: "", accountNumber: "", ifsc: "", branch: "", upi: "" };
  return { accountId: a._id, accountName: a.accountName || s.businessName, accountNumber: a.accountNumber, ifsc: a.ifsc, branch: a.branch, upi: a.upi };
};
export default Settings;
