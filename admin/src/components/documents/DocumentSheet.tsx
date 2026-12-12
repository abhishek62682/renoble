import { useLayoutEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/LogoMark";
import { calcTotals, formatINR, KIND_LABEL, METHOD_LABEL, type BankDetails, type DocKind, type DocumentRecord, type PaymentMethod } from "@/types/agency";
import { UpiQr } from "@/components/documents/UpiQr";


/** A4 in CSS px at the PDF's native size (595 × 842 pt). Everything below is positioned from the reference invoice. */
export const SHEET_W = 595;
export const SHEET_H = 842;

type Sheet = Pick<DocumentRecord, "items" | "taxPercent" | "advanceReceived" | "billedTo" | "from" | "thankYou" | "terms" | "issueDate" | "dueDate" | "paymentInfo" | "showQr" | "settlement" | "projectTotal" | "paidBefore"> & {
  kind: DocKind;
  status?: string;
  part?: DocumentRecord["part"];
  project?: DocumentRecord["project"]; // receipts: named in the payment line
  number: string;
  bank?: BankDetails & { show?: boolean }; // invoices only
};

const C = {
  dark: "#18181B",
  gray: "#52525B", // all secondary text: headings, address, phone, email, notes
  rule: "#f0f1f4",
  rule2: "#E5E5E5", // borders
  purple: "#7241fa",
  purpleLine: "#7c4cff",
  icon: "#8b919e",
  dot: "#e8743b", // bullet colour
};
const isBullet = (l: string) => /^\s*[-•*]\s+/.test(l);
const stripBullet = (l: string) => l.replace(/^\s*[-•*]\s+/, "");

const money = formatINR;
const ACCENT = "#7241fa"; // highlighted total line
const COLS = "283px 40px 90px 86px"; // Description | Qty | Rate | Total (+16px padding = 515)

const sheetDate = (iso?: string | null) => {
  const d = iso ? new Date(iso) : null;
  return d && !isNaN(d.getTime()) ? d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";
};

export function DocumentSheet({ doc }: { doc: Sheet }) {
  const s = doc.kind === "receipt" ? doc.settlement : null;
  const items = doc.items;
  const taxPercent = doc.taxPercent;
  const t = calcTotals(doc);
  const isInvoice = doc.kind === "invoice";
  const isReceipt = doc.kind === "receipt";
  const hasTax = (Number(taxPercent) || 0) > 0;

  // invoices: payments received before this invoice are shown above it, never billed again.
  // Older invoices deducted them from the full project price ("advanceReceived").
  const legacy = isInvoice && t.advance > 0;
  const paidBefore = isInvoice ? (legacy ? t.advance : doc.paidBefore || 0) : 0;
  const projectTotal = legacy ? t.total : doc.projectTotal ?? 0;
  const showProject = isInvoice && paidBefore > 0 && projectTotal > 0;
  const isAdvance = isInvoice && (doc.part === "advance" || /^advance/i.test(items[0]?.description ?? ""));

  // receipts: once something was paid before, the receipt shows where the whole project stands
  const rProject = !!s && (s.projectTotal ?? 0) > 0;
  const rPaidBefore = s?.projectPaidBefore ?? 0;
  const rLeft = rProject ? Math.max(s!.projectTotal! - rPaidBefore - s!.received, 0) : s?.balance ?? 0;
  const rFinal = rProject && rPaidBefore > 0 && rLeft <= 0;
  const method = isReceipt && doc.paymentInfo?.method ? METHOD_LABEL[doc.paymentInfo.method as PaymentMethod] ?? doc.paymentInfo.method : "";

  const subtitle = isReceipt
    ? (rFinal ? "Final payment confirmation" : "Payment confirmation")
    : isInvoice ? (isAdvance ? "Advance payment request" : showProject ? "Remaining project payment request" : "Payment request")
    : "Project estimate";
  const status = isReceipt ? "Paid"
    : isInvoice ? ({ paid: "Paid", partially_paid: "Partially paid", draft: "Draft" } as Record<string, string>)[doc.status ?? ""] ?? "Payment due"
    : "";
  const finalColor = C.dark;

  const b = doc.bank;
  const showQr = isInvoice && !!doc.showQr && !!b?.upi;
  // "Notes & Terms": one bullet per line of the terms box (not shown on receipts)
  const termLines = isReceipt ? [] : (doc.terms || "").split("\n").map((l) => stripBullet(l).trim()).filter(Boolean);
  // quotations say how long they stay valid, worked out from the issue and valid-until dates
  const validDays = doc.kind === "quotation" && doc.dueDate
    ? Math.max(Math.round((new Date(doc.dueDate).getTime() - new Date(doc.issueDate).getTime()) / 86400000), 0) : null;
  const bankLines = isInvoice && b && b.show !== false
    ? ([["Account name", b.accountName], ["A/c No", b.accountNumber], ["IFSC", b.ifsc], ["Branch", b.branch], ["UPI", b.upi]] as const).filter(([, v]) => v)
    : [];

  const cap: React.CSSProperties = { fontSize: 9.5, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase" };
  const label: React.CSSProperties = { ...cap, color: C.gray, marginBottom: 4 };
  // used for BOTH "Billed to" and "From": same order, spacing and colours
  // name → address 4px, address → phone 4px, phone → email: no extra gap
  const partyText: React.CSSProperties = { color: C.gray }; // font size stays as it was (inherits 11.5px)
  const party = (p: Sheet["billedTo"]) => (
    <div style={{ overflowWrap: "anywhere", wordBreak: "break-word" }}>
      <div style={{ color: C.dark, fontWeight: 600 }}>{p.name || "—"}</div>
      {p.address && <div style={{ ...partyText, marginTop: 4, whiteSpace: "pre-line" }}>{p.address}</div>}
      {p.phone && <div style={{ ...partyText, marginTop: 4 }}>{p.phone}</div>}
      {p.email && <div style={partyText}>{p.email}</div>}
    </div>
  );
  const row = (name: string, value: string, opts: { last?: boolean; strong?: boolean } = {}) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 32, boxSizing: "border-box", padding: "0 8px", borderBottom: opts.last ? "none" : `1px solid ${C.rule}` }}>
      <span style={{ color: opts.strong ? C.dark : C.gray }}>{name}</span>
      <span style={{ fontWeight: opts.strong ? 700 : 400 }}>{value}</span>
    </div>
  );
  const finalRow = (name: string, value: string) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 38, boxSizing: "border-box", margin: "6px 0 4px", padding: "0 8px", borderTop: `1.5px solid ${C.dark}`, borderBottom: `1.5px solid ${C.dark}`, color: finalColor }}>
      <span style={{ fontSize: 13, fontWeight: 700 }}>{name}</span>
      <span style={{ fontSize: 17.5, fontWeight: 700 }}>{value}</span>
    </div>
  );
  // receipts read simply for the client: what the payment was for (older receipts are worded the same way)
  // the project's own name only, without the services added to it ("Speight Designs – Website Development" → "Speight Designs")
  const projectName = doc.project && typeof doc.project === "object" ? doc.project.name.split(/\s+[–-]\s+/)[0].trim() : "";
  const lineDescription = (d: string) => {
    if (!isReceipt) return d;
    const forWhat = projectName ? ` (${projectName})` : " for your project";
    if (/^advance/i.test(d)) return `Advance payment${forWhat}`;
    if (/^(final|remaining)/i.test(d) || (rFinal && !/^(part|full)/i.test(d))) return `Final payment${forWhat}`;
    if (/^part/i.test(d)) return `Part payment${forWhat}`;
    if (/^full/i.test(d)) return `Full payment${forWhat}`;
    return d;
  };

  // the page has a fixed size: tell the editor when the items run into the text at the bottom
  const totalsRef = useRef<HTMLDivElement>(null);
  const closingRef = useRef<HTMLDivElement>(null);
  const [tooLong, setTooLong] = useState(false);
  useLayoutEffect(() => {
    const totals = totalsRef.current;
    if (!totals?.offsetParent) return;
    const bottom = (totals.offsetParent as HTMLElement).offsetTop + totals.offsetTop + totals.offsetHeight;
    setTooLong(bottom > (closingRef.current?.offsetTop ?? 773) + 1);
  });

  return (
    <div
      id="print-doc"
      style={{
        position: "relative", width: SHEET_W, height: SHEET_H, background: "#FFFFFF", color: C.dark, overflow: "hidden",
        fontFamily: "\"Helvetica Neue\", Helvetica, Arial, sans-serif", fontSize: 11.5, lineHeight: "17px",
      }}
    >
      {tooLong && (
        <div className="doc-warning" role="alert" style={{ position: "absolute", left: 0, right: 0, top: 0, zIndex: 1, background: "#fef3c7", color: "#92400e", textAlign: "center", padding: "3px 8px", fontWeight: 500 }}>
          Too long for one page. Shorten the items or notes.
        </div>
      )}

      {/* every receipt acknowledges money received: a faint PAID watermark behind the content */}
      {isReceipt && (
        <div aria-hidden style={{
          position: "absolute", left: "50%", top: "52%", transform: "translate(-50%, -50%) rotate(-30deg)", pointerEvents: "none", userSelect: "none",
          fontSize: 150, fontWeight: 700, lineHeight: 1, letterSpacing: "0.06em", color: ACCENT, opacity: 0.05, whiteSpace: "nowrap",
        }}>PAID</div>
      )}

      {/* brand bar */}
      <div style={{ position: "absolute", left: 40, top: 32, display: "flex", alignItems: "center", gap: 8 }}>
        <LogoMark size={26} />
        <span style={{ fontSize: 14, fontWeight: 700, letterSpacing: "-0.01em" }}>Renoble</span>
      </div>

      {/* title · number + status */}
      <div style={{ position: "absolute", left: 40, right: 40, top: 84, display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontSize: 32, fontWeight: 700, lineHeight: "36px", letterSpacing: "-0.02em", textTransform: "uppercase" }}>{KIND_LABEL[doc.kind]}</div>
          <div style={{ marginTop: 2, color: C.gray }}>{subtitle}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 13, fontWeight: 700 }}>{doc.number?.replace(/^RENOBLE-/, "") || "—"}</div>
          {status && (
            <span style={{
              display: "inline-block", marginTop: 5, padding: "3px 8px", borderRadius: 999, ...cap, fontSize: 9,
              color: ACCENT, background: "#f1ecff",
            }}>{status}</span>
          )}
        </div>
      </div>

      <div style={{ position: "absolute", left: 40, top: 150, width: 515 }}>
      {/* dates / billed to / from: three columns, equal 14px padding */}
      <div style={{ width: 515, minHeight: 100, marginBottom: 26, boxSizing: "border-box", border: `1px solid ${C.rule2}`, borderRadius: 6, background: "#FFFFFF", display: "grid", gridTemplateColumns: "150px 190px 175px" }}>
        <div style={{ padding: 14 }}>
          <div style={label}>{isReceipt ? "Payment date" : "Issue date"}</div>
          <div style={{ fontWeight: 700 }}>{sheetDate(isReceipt ? doc.paymentInfo?.receivedDate || doc.issueDate : doc.issueDate)}</div>
          {isReceipt && method && (
            <>
              <div style={{ ...label, marginTop: 12 }}>Payment method</div>
              <div style={{ fontWeight: 700 }}>{method}</div>
            </>
          )}
          {!isReceipt && (
            <>
              <div style={{ ...label, marginTop: 12 }}>{doc.kind === "quotation" ? "Valid until" : "Due date"}</div>
              <div style={{ fontWeight: 700 }}>{sheetDate(doc.dueDate)}</div>
            </>
          )}
        </div>
        <div style={{ padding: 14, borderLeft: `1px solid ${C.rule2}` }}>
          <div style={label}>{doc.kind === "quotation" ? "Prepared for" : "Billed to"}</div>
          {party(doc.billedTo)}
        </div>
        <div style={{ padding: 14, borderLeft: `1px solid ${C.rule2}` }}>
          <div style={label}>From</div>
          {party(doc.from)}
        </div>
      </div>

        <div style={{ minHeight: 110 }}>
        <div style={{ display: "grid", gridTemplateColumns: COLS, height: 28, boxSizing: "border-box", padding: "9px 8px 0", borderBottom: `1px solid ${C.rule2}`, ...cap, color: C.gray }}>
          <span>Description</span>
          <span style={{ textAlign: "center" }}>Qty</span>
          <span style={{ textAlign: "right" }}>Rate</span>
          <span style={{ textAlign: "right" }}>Total</span>
        </div>
        {items.map((it, i) => (
          <div key={i} style={{ display: "grid", gridTemplateColumns: COLS, padding: "11px 8px", borderBottom: `1px solid ${C.rule}`, alignItems: "start" }}>
            <div style={{ paddingRight: 12 }}>
              <div style={{ fontSize: 12.5, fontWeight: 700 }}>{it.title || "Untitled item"}</div>
              {lineDescription(it.description || "") && (
                <div style={{ marginTop: 2, color: C.gray, fontSize: 10.5, lineHeight: "15px" }}>
                  {lineDescription(it.description || "").split("\n").map((line, k) => (isBullet(line)
                    ? <div key={k} style={{ display: "flex", gap: 6, paddingLeft: 6 }}><span style={{ color: C.dot }}>•</span><span>{stripBullet(line)}</span></div>
                    : <div key={k}>{line}</div>))}
                </div>
              )}
            </div>
            <span style={{ textAlign: "center" }}>{it.qty}</span>
            <span style={{ textAlign: "right" }}>{money(it.rate)}</span>
            <span style={{ textAlign: "right", fontWeight: 700 }}>{money((Number(it.qty) || 0) * (Number(it.rate) || 0))}</span>
          </div>
        ))}
        </div>

      {/* totals */}
      <div ref={totalsRef} style={{ width: 515, paddingTop: 14 }}>
        <div style={{ marginLeft: 255, width: 260 }}>
          {doc.kind === "quotation" && (
            <>
              {row("Subtotal", money(t.subtotal))}
              {row(`Tax (${taxPercent || 0}%)`, money(t.tax), { last: true })}
              {finalRow("Grand total", money(t.total))}
            </>
          )}
          {/* invoice: the project cost, what was paid before, what this invoice requests, then the amount due now */}
          {isInvoice && (() => {
            const hasProject = projectTotal > 0;
            const requested = legacy ? t.due : t.subtotal;
            const pct = hasProject ? Math.round((requested / projectTotal) * 100) : 0;
            const tax: [string, string][] = hasTax && !legacy ? [[`Tax (${taxPercent}%)`, money(t.tax)]] : [];
            const above: [string, string][] = hasProject && isAdvance
              ? [["Total Project Amount", money(projectTotal)], [`Advance Requested (${pct}%)`, money(requested)], ...tax]
              : hasProject && paidBefore > 0
                ? [["Total Project Amount", money(projectTotal)], ["Advance Payment Received", `- ${money(paidBefore)}`], ...tax]
                : tax.length ? [["Subtotal", money(t.subtotal)], ...tax] : [];
            const dueLabel = hasProject && paidBefore > 0 && !isAdvance ? "Balance Due" : "Amount Due Now";
            return (
              <>
                {above.map(([k, v], i) => <div key={k}>{row(k, v, { last: i === above.length - 1 })}</div>)}
                {finalRow(dueLabel, money(t.due))}
              </>
            );
          })()}
          {/* receipt: the project amount, what was received, what is left on the project */}
          {isReceipt && (() => {
            return (
              <>
                {rProject
                  ? row("Total Project Amount", money(s!.projectTotal!), { last: !rFinal })
                  : s && row("Invoice Amount", money(s.total), { last: true })}
                {rFinal && row("Previous Advance Received", money(rPaidBefore), { last: true })}
                {finalRow(rFinal ? "Final Payment Received" : "Amount Received", money(s ? s.received : t.subtotal))}
                {rLeft > 0 && row("Remaining Balance", money(rLeft), { last: true, strong: true })}
              </>
            );
          })()}
        </div>
      </div>
      </div>

      {/* closing note + terms: anchored just above the footer rule and growing upward, so long terms never touch the footer */}
      {(doc.thankYou || termLines.length > 0 || validDays !== null || bankLines.length > 0 || showQr) && (
        <div ref={closingRef} style={{ position: "absolute", left: 40, right: 40, bottom: SHEET_H - 773, display: "flex", alignItems: "flex-end", gap: 16 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {bankLines.length > 0 && (
            <div style={{ marginBottom: 10 }}>
              <div style={{ fontWeight: 500 }}>Payment details</div>
              {bankLines.map(([k, v]) => <div key={k} style={{ color: C.gray }}>{k}: {v}</div>)}
            </div>
          )}
          {termLines.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontWeight: 500, marginBottom: 2 }}>Notes &amp; Terms</div>
              {termLines.map((line, k) => (
                <div key={k} style={{ display: "flex", gap: 6, paddingLeft: 6, color: C.gray }}><span style={{ color: C.dot }}>•</span><span>{line}</span></div>
              ))}
            </div>
          )}
          {doc.thankYou && <div style={{ fontWeight: 500 }}>{doc.thankYou}</div>}
          {validDays !== null && <div style={{ color: C.gray }}>This quotation is valid for {validDays} days from the issue date.</div>}
        </div>
        {/* sits beside the text, so it takes no extra height */}
        {showQr && (
          <div style={{ width: 92, textAlign: "center", color: C.gray }}>
            <UpiQr upi={b!.upi} name={b!.accountName} amount={t.due} note={doc.number} size={92} />
            Scan to pay (UPI)
          </div>
        )}
        </div>
      )}

      {/* footer: website on the left, phone + email on the right */}
      <div style={{ position: "absolute", left: 40, top: 781, width: 515, borderTop: `1px solid ${C.rule2}` }} />
      <div style={{ position: "absolute", left: 40, top: 794, width: 515, display: "flex", justifyContent: "space-between", color: C.gray }}>
        <span>{doc.from.website || "renoble.agency"}</span>
        <span style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {doc.from.phone && <span>{doc.from.phone}</span>}
          {doc.from.phone && doc.from.email && <span style={{ width: 1, height: 12, background: C.rule2 }} />}
          {doc.from.email && <span>{doc.from.email}</span>}
        </span>
      </div>
    </div>
  );
}

/** PDF file name, e.g. "Invoice-0012-Naqsha-Studio" (type + number + client). */
export function pdfName(kind: DocKind, number: string, client?: string) {
  const no = (number || "").split("-").filter(Boolean).pop() ?? "";
  const who = (client || "").trim().replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 25).replace(/-+$/g, "");
  return [KIND_LABEL[kind], no, who].filter(Boolean).join("-");
}

/** Opens the print dialog (choose "Save as PDF"); the browser uses the page title as the file name. */
export function printDocument(name: string) {
  const prev = document.title;
  document.title = name;
  const restore = () => { document.title = prev; window.removeEventListener("afterprint", restore); };
  window.addEventListener("afterprint", restore);
  window.print();
}