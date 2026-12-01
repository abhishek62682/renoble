import { nextSeq, peekSeq } from "../model/counter-model.js";

const PREFIX = { quotation: "QT", invoice: "INV", receipt: "RCT" };

// Running number per calendar year: INV-2026-001, INV-2026-002, … (restarts each 1 January)
const numberParts = (kind, date) => {
  const y = date.getFullYear();
  return { key: `${PREFIX[kind]}-${y}`, fmt: (seq) => `${PREFIX[kind]}-${y}-${String(seq).padStart(3, "0")}` };
};

export const makeNumber = async (kind, date) => {
  const { key, fmt } = numberParts(kind, date);
  return fmt(await nextSeq(key));
};

/** The number the next save will get, without using it up. */
export const peekNumber = async (kind, date) => {
  const { key, fmt } = numberParts(kind, date);
  return fmt(await peekSeq(key));
};
