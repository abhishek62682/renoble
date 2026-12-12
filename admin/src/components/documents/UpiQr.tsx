import { useMemo } from "react";
import QRCode from "qrcode";

const INK = "#222222";
const QUIET = 1.5; // empty border, in modules

/**
 * UPI payment QR code for one bank account, drawn in the Renoble style:
 * round dots, rounded corner squares and the Renoble mark on a dark disc in the middle.
 * With `amount` the amount is filled in when the client scans; `note` shows as the payment remark.
 */
export function UpiQr({ upi, name, amount, note, size = 92 }: { upi: string; name?: string; amount?: number; note?: string; size?: number }) {
  const amt = Number(amount) > 0 ? `&am=${Number(amount).toFixed(2)}` : "";
  const tn = note ? `&tn=${encodeURIComponent(note)}` : "";
  const value = `upi://pay?pa=${encodeURIComponent(upi)}${name ? `&pn=${encodeURIComponent(name)}` : ""}${amt}&cu=INR${tn}`;

  const svg = useMemo(() => {
    // high error correction, so the logo in the middle doesn't stop it scanning
    const { modules } = QRCode.create(value, { errorCorrectionLevel: "H" });
    const n = modules.size;
    const view = n + QUIET * 2;
    const c = view / 2;
    const disc = n * 0.13; // logo disc radius
    const clear = disc + 0.9; // keep a white ring around it

    const inEye = (r: number, col: number) =>
      (r < 7 && col < 7) || (r < 7 && col >= n - 7) || (r >= n - 7 && col < 7);

    const dots: string[] = [];
    for (let r = 0; r < n; r++) {
      for (let col = 0; col < n; col++) {
        if (!modules.get(r, col) || inEye(r, col)) continue;
        const x = col + QUIET + 0.5, y = r + QUIET + 0.5;
        if (Math.hypot(x - c, y - c) < clear) continue;
        dots.push(`M${x - 0.42},${y}a0.42,0.42 0 1,0 0.84,0a0.42,0.42 0 1,0 -0.84,0`);
      }
    }
    const eyes = [[0, 0], [0, n - 7], [n - 7, 0]].map(([r, col]) => ({ x: col + QUIET, y: r + QUIET }));
    return { view, c, disc, dots: dots.join(""), eyes };
  }, [value]);

  const mark = (svg.disc * 2 * 0.62 * size) / svg.view;
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <svg viewBox={`0 0 ${svg.view} ${svg.view}`} width={size} height={size} style={{ display: "block" }} role="img" aria-label="UPI payment QR code">
        <rect width={svg.view} height={svg.view} fill="#fff" />
        <path d={svg.dots} fill={INK} />
        {svg.eyes.map(({ x, y }) => (
          <g key={`${x}-${y}`}>
            <rect x={x + 0.5} y={y + 0.5} width={6} height={6} rx={2} fill="none" stroke={INK} strokeWidth={1} />
            <rect x={x + 2} y={y + 2} width={3} height={3} rx={0.9} fill={INK} />
          </g>
        ))}
        <circle cx={svg.c} cy={svg.c} r={svg.disc} fill={INK} />
      </svg>
      <img
        src="/frame-13.png"
        alt=""
        style={{ position: "absolute", left: "50%", top: "50%", width: mark, height: mark, transform: "translate(-50%, -50%)", objectFit: "contain", WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }}
      />
    </div>
  );
}