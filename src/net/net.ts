import { fromB64, squeeze, toB64, unsqueeze } from "../codec";
import type { FlockId, FriendId, Hands, LockMessage, RaiderId, ToolId, TrickId, VisitorId, WeatherId, Week, Who, Worn } from "../game";
import { grow, mark, passwordIn, shrink } from "./sdp";

// The link between two players, as Cluck & Cover has it: there is no server. They swap a pair of codes by any
// messenger they like, and the two browsers then talk directly.

export type NetMessage =
  | LockMessage
  /**
   * Hello, with a name and the version of the rules. `ask` asks for one back. `has` is the night this device has kept
   * from before the link dropped, and whose seat it is in. `hats` is what this player's birds wear, and `looks` whoever
   * has her own look on. `more` is the nights of the second year and by the calendar that are open to this player, and
   * `week` a busy week for two that was left.
   */
  | { k: "hi"; name: string; v: number; ask: boolean; has: { seed: number; seat: Who } | null; hats?: Worn; looks?: FlockId[]; more?: number[]; week?: Week | null }
  /**
   * The host has picked a night, and the seed it is to be played from. NO_NIGHT is back to the list. For a night of a
   * busy week there is the week as well, and once both have picked who works, the two hands. Without those it is the page to pick them on.
   */
  | { k: "night"; id: number; seed: number; weather?: WeatherId; pedlar?: boolean; visitor?: VisitorId; week?: Week; hands?: Hands }
  /** Who this player has picked so far for a night of a busy week, whether they are ready, and the flock they bring. `ask` asks for the other's. */
  | { k: "picks"; s: number; cards: FlockId[]; ready: boolean; flock: FlockId[]; ask: boolean }
  /** The cards and tools this player means to take, who is to help and the trick for Fern, which only the one who invited has a say in, and whether they are ready. `ask` asks for the other's. */
  | { k: "cards"; s: number; cards: FlockId[]; tools: ToolId[]; trick: TrickId | null; friend: FriendId; ready: boolean; ask: boolean }
  /** The night as it was when the link dropped, for a player who has come back, and which seat is theirs. */
  | { k: "back"; id: number; seed: number; seat: Who; kept: Kept | null; weather?: WeatherId; pedlar?: boolean; visitor?: VisitorId; week?: Week; hands?: Hands }
  /** Look here: a square pointed at for the other player. Not part of the yard. */
  | { k: "look"; s: number; row: number; col: number }
  | { k: "bye" }
  | { k: "p"; n: number }
  | { k: "q"; n: number };

/** A night under way, as plain data. */
export interface Kept {
  /** The whole yard: see wholeYard in lockstep.ts. */
  g: unknown;
  speed: number;
  met: RaiderId[];
  /** Each player's cards. */
  cards: [FlockId[], FlockId[]];
  /** And the tools each brought. */
  tools: [ToolId[], ToolId[]];
}

/** The number that stands for no night at all. Nought is the endless one. */
export const NO_NIGHT = -999;

/** Goes up whenever a change to the rules would have two versions play the same yard differently. */
export const RULES_VERSION = 15;

// A public STUN server lets two players behind home routers find each other. On one network it is not needed.
const CONFIG: RTCConfiguration = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };

/** A browser's description of itself as a code to send. `to` is the password of the invite it replies to. */
export async function writeCode(sdp: string, to?: string): Promise<string> {
  const small = shrink(sdp, to);
  return small ? "c" + toB64(small) : squeeze(sdp);
}

/** The reverse, from the code by itself, a link with one in it, or a message with the link in. Throws if it is not one of ours, or not all there. */
export async function readCode(text: string): Promise<{ sdp: string; to: number | null }> {
  const code = text.match(/#(?:join|reply)=([\w-]+)/)?.[1] ?? text.trim();
  if (code[0] === "c") return grow(fromB64(code.slice(1)));
  const sdp = await unsqueeze(code);
  if (!sdp.startsWith("v=0")) throw new Error("not an invite code");
  return { sdp, to: null };
}

const isInvite = (sdp: string) => sdp.includes("a=setup:actpass");

export class NetLink {
  private pc = new RTCPeerConnection(CONFIG);
  private channel: RTCDataChannel | null = null;
  private listeners = new Set<(m: NetMessage) => void>();
  private pongs = new Map<number, () => void>();
  private pings = 0;
  onOpen: () => void = () => {};
  onClose: () => void = () => {};
  onShaky: (shaky: boolean) => void = () => {};

  constructor() {
    this.pc.oniceconnectionstatechange = () => {
      const s = this.pc.iceConnectionState;
      if (s === "disconnected") this.onShaky(true);
      else if (s === "connected" || s === "completed") this.onShaky(false);
      else if (s === "failed") this.onClose();
    };
  }

  get open(): boolean {
    return this.channel?.readyState === "open";
  }

  private wire(ch: RTCDataChannel) {
    this.channel = ch;
    ch.onopen = () => this.onOpen();
    ch.onclose = () => this.onClose();
    ch.onmessage = (e) => {
      let m: NetMessage;
      try {
        m = JSON.parse(e.data) as NetMessage;
      } catch {
        return;
      }
      if (!m) return;
      if (m.k === "p") this.send({ k: "q", n: m.n });
      else if (m.k === "q") this.pongs.get(m.n)?.();
      else this.listeners.forEach((fn) => fn(m));
    };
  }

  /** The finished local description, once the browser has gathered its routes (or three seconds have passed). */
  private async code(to?: string): Promise<string> {
    if (this.pc.iceGatheringState !== "complete") {
      await new Promise<void>((done) => {
        const timer = setTimeout(done, 3000);
        this.pc.addEventListener("icegatheringstatechange", () => {
          if (this.pc.iceGatheringState === "complete") {
            clearTimeout(timer);
            done();
          }
        });
      });
    }
    return writeCode(this.pc.localDescription?.sdp ?? "", to);
  }

  /** Host, step 1: make an invite code to send to the other player. */
  async host(): Promise<string> {
    this.wire(this.pc.createDataChannel("battle", { ordered: true }));
    await this.pc.setLocalDescription(await this.pc.createOffer());
    return this.code();
  }

  /** Guest: take the host's invite and make a reply code to send back. */
  async join(invite: string): Promise<string> {
    this.pc.ondatachannel = (e) => this.wire(e.channel);
    const { sdp } = await readCode(invite);
    if (!isInvite(sdp)) throw new Error("not an invite code");
    await this.pc.setRemoteDescription({ type: "offer", sdp });
    await this.pc.setLocalDescription(await this.pc.createAnswer());
    return this.code(passwordIn(sdp));
  }

  /** Host, step 2: take the guest's reply. The link opens shortly after. "old" is a reply to some other invite, and "used" is a second reply to this one, which cannot take two. */
  async accept(reply: string): Promise<"" | "old" | "used"> {
    const { sdp, to } = await readCode(reply);
    if (isInvite(sdp)) throw new Error("not a reply code");
    if (to !== null && to !== mark(passwordIn(this.pc.localDescription?.sdp ?? ""))) return "old";
    if (this.pc.signalingState !== "have-local-offer") return "used";
    await this.pc.setRemoteDescription({ type: "answer", sdp });
    return "";
  }

  send(m: NetMessage) {
    if (this.open) this.channel!.send(JSON.stringify(m));
  }

  /** Round trip to the other player and back, in milliseconds. Infinity if no answer comes. */
  ping(): Promise<number> {
    const n = ++this.pings;
    const sent = performance.now();
    return new Promise((done) => {
      const timer = setTimeout(() => {
        this.pongs.delete(n);
        done(Infinity);
      }, 2000);
      this.pongs.set(n, () => {
        clearTimeout(timer);
        this.pongs.delete(n);
        done(performance.now() - sent);
      });
      this.send({ k: "p", n });
    });
  }

  /** Listen for messages. Returns a function that stops listening. */
  subscribe(fn: (m: NetMessage) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  close() {
    this.send({ k: "bye" });
    this.onClose = () => {};
    this.onShaky = () => {};
    this.channel?.close();
    this.pc.close();
  }
}
