// What a browser says about how to reach it (an SDP) runs to seven hundred letters, and nearly all of them are
// the same every time. This keeps the parts that differ, as bytes: the two passwords, the fingerprint of its
// certificate and where it can be found. The rest is written back in at the other end. Around ninety bytes,
// which makes a QR code small enough to be read off a phone's screen.

/** One place a browser can be reached. */
interface Route {
  /** 0 is its own network, 1 is as its router is seen from outside, 2 is through a relay. */
  via: 0 | 1 | 2;
  host: string;
  port: number;
}

const VIA = ["host", "srflx", "relay"] as const;
/** How much each is preferred, as the standard has it. */
const PREFER = [126, 100, 0] as const;
/** More than this are routes to the same places by other doors. */
const MOST_ROUTES = 6;
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** A small sum over some text, to tell one invite from another and a whole code from half of one. */
export function mark(text: string | Uint8Array): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ (typeof text === "string" ? text.charCodeAt(i) : text[i]), 0x01000193);
  return ((h >>> 16) ^ h) & 0xffff;
}

/** A line of it, by how it starts. */
const line = (sdp: string, start: string) => sdp.split(/\r?\n/).find((l) => l.startsWith(start))?.slice(start.length).trim() ?? "";
export const passwordIn = (sdp: string) => line(sdp, "a=ice-pwd:");

// A password is letters from one set of sixty-four, or sixteen for Firefox. The first byte is how long it is, and which.
function putWord(out: number[], word: string) {
  const hex = /^([0-9a-f]{2})+$/.test(word);
  if (word.length > 127 || !(hex || /^[A-Za-z0-9+/]+$/.test(word))) throw new Error("not a word it knows");
  out.push(word.length | (hex ? 128 : 0));
  const bits = hex ? 4 : 6;
  let held = 0, n = 0;
  for (const c of word) {
    held = (held << bits) | (hex ? parseInt(c, 16) : LETTERS.indexOf(c));
    n += bits;
    if (n >= 8) out.push((held >> (n -= 8)) & 255);
  }
  if (n) out.push((held << (8 - n)) & 255);
}

/** Reads bytes in turn. Running out of them means the code was cut short. */
class Reader {
  at = 0;
  constructor(readonly bytes: Uint8Array) {}
  take(): number {
    if (this.at >= this.bytes.length) throw new Error("cut short");
    return this.bytes[this.at++];
  }
  some(n: number): number[] {
    return Array.from({ length: n }, () => this.take());
  }
  word(): string {
    const head = this.take();
    const bits = head & 128 ? 4 : 6;
    let held = 0, n = 0, out = "";
    while (out.length < (head & 127)) {
      if (n < bits) {
        held = (held << 8) | this.take();
        n += 8;
      }
      const v = (held >> (n -= bits)) & ((1 << bits) - 1);
      out += bits === 4 ? v.toString(16) : LETTERS[v];
    }
    return out;
  }
}

const hexOf = (bytes: number[]) => bytes.map((b) => b.toString(16).padStart(2, "0")).join("");
const bytesOf = (hex: string) => hex.match(/../g)!.map((h) => parseInt(h, 16));

/** An address as bytes, and which kind it is: 0 for the older sort, 1 for the longer sort, 2 for a name that only the same network knows. */
function addressBytes(host: string): [number, number[]] {
  const four = host.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (four) return [0, four.slice(1).map((n) => Number(n) & 255)];
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.local$/i.test(host)) return [2, bytesOf(host.slice(0, 36).replace(/-/g, ""))];
  if (!/^[0-9a-f:]+$/i.test(host)) throw new Error("not an address it knows");
  const [a, b] = host.split("::").map((half) => (half ? half.split(":") : []));
  const groups = b ? [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b] : a;
  if (groups.length !== 8) throw new Error("not an address it knows");
  return [1, groups.flatMap((x) => bytesOf(x.padStart(4, "0")))];
}

function addressText(kind: number, r: Reader): string {
  if (kind === 0) return r.some(4).join(".");
  const h = hexOf(r.some(16));
  if (kind === 1) return h.match(/..../g)!.map((x) => x.replace(/^0{1,3}/, "")).join(":");
  if (kind === 2) return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}.local`;
  throw new Error("not an address it knows");
}

function routesIn(sdp: string): Route[] {
  const out: Route[] = [];
  for (const l of sdp.split(/\r?\n/)) {
    const m = l.match(/^a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ (\w+)/i);
    if (!m) continue;
    const via = VIA.indexOf(m[3] as (typeof VIA)[number]) as 0 | 1 | 2;
    if (via >= 0 && !out.some((r) => r.host === m[1] && r.port === Number(m[2]))) out.push({ via, host: m[1], port: Number(m[2]) });
  }
  // One of each kind before a second of any, so that leaving some out leaves out the least.
  const turn = (r: Route) => out.filter((x) => x.via === r.via).indexOf(r);
  return out.map((r) => ({ r, t: turn(r) })).sort((a, b) => a.t - b.t || a.r.via - b.r.via).slice(0, MOST_ROUTES).map((x) => x.r);
}

/** The parts that matter, or null if there is something here that could not be put back. `to` is the password of the invite this replies to. */
export function shrink(sdp: string, to?: string): Uint8Array | null {
  try {
    const setup = line(sdp, "a=setup:");
    const print = line(sdp, "a=fingerprint:sha-256 ").split(":");
    if (line(sdp, "a=mid:") !== "0" || print.length !== 32 || (sdp.match(/^m=/gm) ?? []).length !== 1) return null;
    if (to === undefined ? setup !== "actpass" : setup !== "active" && setup !== "passive") return null;
    const out: number[] = [to === undefined ? 0 : setup === "active" ? 1 : 2];
    if (to !== undefined) out.push(mark(to) >> 8, mark(to) & 255);
    putWord(out, line(sdp, "a=ice-ufrag:"));
    putWord(out, passwordIn(sdp));
    out.push(...print.map((h) => parseInt(h, 16)));
    for (const r of routesIn(sdp)) {
      const [kind, bytes] = addressBytes(r.host);
      out.push(r.via | (kind << 2), ...bytes, r.port >> 8, r.port & 255);
    }
    const sum = mark(Uint8Array.from(out));
    out.push(sum >> 8, sum & 255);
    return Uint8Array.from(out);
  } catch {
    return null;
  }
}

/** The whole of it again, and for a reply the mark of the invite it answers. Throws if it is not one of these or not all there. */
export function grow(bytes: Uint8Array): { sdp: string; to: number | null } {
  const body = bytes.subarray(0, Math.max(0, bytes.length - 2));
  if (bytes.length < 40 || mark(body) !== ((bytes[bytes.length - 2] << 8) | bytes[bytes.length - 1])) throw new Error("not all there");
  const r = new Reader(body);
  const kind = r.take();
  if (kind > 2) throw new Error("not a code");
  const [hi, lo] = kind ? r.some(2) : [0, 0];
  const name = r.word();
  const password = r.word();
  const print = r.some(32).map((b) => b.toString(16).padStart(2, "0").toUpperCase()).join(":");
  const routes: string[] = [];
  while (r.at < body.length) {
    const head = r.take();
    const via = head & 3;
    if (via > 2) throw new Error("not a code");
    const host = addressText(head >> 2, r);
    const [a, b] = r.some(2);
    const i = routes.length;
    // `>>> 0` keeps it from going below nought.
    const weight = ((PREFER[via] << 24) | ((65535 - i) << 8) | 255) >>> 0;
    routes.push(`a=candidate:${i + 1} 1 udp ${weight} ${host} ${(a << 8) | b} typ ${VIA[via]}${via ? " raddr 0.0.0.0 rport 0" : ""}`);
  }
  const lines = [
    "v=0", "o=- 1 2 IN IP4 127.0.0.1", "s=-", "t=0 0", "a=group:BUNDLE 0", "a=msid-semantic: WMS",
    "m=application 9 UDP/DTLS/SCTP webrtc-datachannel", "c=IN IP4 0.0.0.0", ...routes,
    `a=ice-ufrag:${name}`, `a=ice-pwd:${password}`, "a=ice-options:trickle", `a=fingerprint:sha-256 ${print}`,
    `a=setup:${["actpass", "active", "passive"][kind]}`, "a=mid:0", "a=sctp-port:5000", "a=max-message-size:262144",
  ];
  return { sdp: `${lines.join("\r\n")}\r\n`, to: kind ? (hi << 8) | lo : null };
}
