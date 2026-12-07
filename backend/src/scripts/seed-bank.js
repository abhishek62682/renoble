// Saves the bank details printed on invoices from the SEED_BANK_* env values.
// They can't be edited in the app; run `npm run seed` (or seed:prod) after changing them.
import mongoose from "mongoose";
import { loadSettings } from "../model/settings-model.js";

const values = {
  bankAccountName: process.env.SEED_BANK_ACCOUNT_NAME,
  bankAccountNumber: process.env.SEED_BANK_ACCOUNT_NUMBER,
  bankIfsc: process.env.SEED_BANK_IFSC,
  bankBranch: process.env.SEED_BANK_BRANCH,
  bankUpi: process.env.SEED_BANK_UPI,
};
const given = Object.fromEntries(Object.entries(values).filter(([, v]) => v?.trim()));

await mongoose.connect(process.env.MONGO_CONNECTION_STRING);
if (Object.keys(given).length === 0) console.log("Skipped bank details: set SEED_BANK_* values");
else {
  const settings = await loadSettings();
  settings.set(given);
  // the seeded details are the default account in the list (added if there is none yet)
  const fields = { accountName: settings.bankAccountName, accountNumber: settings.bankAccountNumber, ifsc: settings.bankIfsc, branch: settings.bankBranch, upi: settings.bankUpi };
  const def = settings.bankAccounts.find((a) => a.isDefault) ?? settings.bankAccounts[0];
  if (def) def.set(fields);
  else settings.bankAccounts.push({ ...fields, isDefault: true });
  await settings.save();
  console.log(`Bank details saved: ${Object.keys(given).join(", ")}`);
}
await mongoose.disconnect();
