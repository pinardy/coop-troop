import qrcode from "qrcode-generator";
import { useMemo } from "react";

/** A QR code for a piece of text, drawn as one SVG path. Dark on light, with the four squares of white round it that cameras look for. */
export function Qr({ text, label }: { text: string; label: string }) {
  const { n, d } = useMemo(() => {
    // The middling error level: what is sent is short enough for the squares to stay large, and a screen may have a glare on it.
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (!qr.isDark(r, c)) continue;
      // Runs along a row go in as one.
      const from = c;
      while (c + 1 < n && qr.isDark(r, c + 1)) c++;
      d += `M${from} ${r}h${c - from + 1}v1h${from - c - 1}z`;
    }
    return { n, d };
  }, [text]);
  return (
    <svg className="qr" viewBox={`-4 -4 ${n + 8} ${n + 8}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect x={-4} y={-4} width={n + 8} height={n + 8} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}
