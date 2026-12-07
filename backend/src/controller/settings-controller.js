import { loadSettings } from "../model/settings-model.js";
import { ok } from "../utils/agency.js";

// GET /settings
export const getSettings = async (req, res) => ok(res, await loadSettings(), "Settings fetched.");

// PUT /settings/bank-accounts — replaces the list; exactly one account is the default
export const saveBankAccounts = async (req, res) => {
  const s = await loadSettings();
  const accounts = req.body.accounts.map(({ _id, ...a }) => ({ ...a, ...(_id && /^[a-f0-9]{24}$/.test(_id) ? { _id } : {}) }));
  const def = Math.max(accounts.findIndex((a) => a.isDefault), 0);
  accounts.forEach((a, i) => { a.isDefault = i === def; });
  s.bankAccounts = accounts;
  await s.save();
  ok(res, s, "Bank accounts saved.");
};

// PUT /settings
export const saveSettings = async (req, res) => {
  const s = await loadSettings();
  s.set(req.body);
  await s.save();
  ok(res, s, "Settings saved.");
};
