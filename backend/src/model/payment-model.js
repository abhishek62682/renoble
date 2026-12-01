import { Schema, model } from "mongoose";

const paymentSchema = new Schema(
  {
    project: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    client: { type: Schema.Types.ObjectId, ref: "Client", required: true },
    amount: { type: Number, required: true, min: [1, "Amount must be greater than 0"] },
    type: { type: String, enum: ["advance", "partial", "final", "subscription", "extra"], required: true },
    // pending = requested/expected, NOT received. Only confirm() moves it to received.
    status: { type: String, enum: ["pending", "received", "cancelled"], default: "pending", index: true },
    dueDate: { type: Date, default: null },
    receivedDate: { type: Date, default: null },
    invoice: { type: Schema.Types.ObjectId, ref: "Document", default: null, index: true }, // the subscription invoice collecting it
    // Subscription billing period this money is for (null on one-time projects).
    periodStart: { type: Date, default: null },
    periodEnd: { type: Date, default: null },
    isPeriodCharge: { type: Boolean, default: false }, // the period's own charge; balances after part payments are false
    billedAmount: { type: Number, default: null }, // a period's own amount, restored if its edited invoice is deleted
    upfront: { type: Boolean, default: false }, // first period paid before billing starts: dated once there is a start date
    autoInvoiced: { type: Boolean, default: false }, // its invoice was made automatically (once only)
    autoCancelled: { type: Boolean, default: false }, // cancelled by stopping the subscription; resuming restores it
    method: { type: String, enum: ["upi", "bank_transfer", "cash", "cheque", "card", "other", null], default: null },
    reference: { type: String, trim: true, default: "" }, // txn / UTR / cheque no.
    note: { type: String, trim: true, default: "" },
    confirmedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    confirmedAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

// Same transaction reference cannot be recorded twice on a project.
paymentSchema.index(
  { project: 1, reference: 1 },
  { unique: true, partialFilterExpression: { reference: { $type: "string", $gt: "" } } }
);

// A period can only be charged once.
paymentSchema.index({ project: 1, periodStart: 1 }, { unique: true, partialFilterExpression: { isPeriodCharge: true } });

export default model("Payment", paymentSchema);
