// Text squeezed into something that can be pasted into a message: deflated where the browser
// can ("z"), plain otherwise ("j"), then base64 with URL-safe characters. Used for online
// invites and for saves.

export const toB64 = (bytes: Uint8Array) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
export const fromB64 = (text: string) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export async function squeeze(text: string): Promise<string> {
  try {
    const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    return "z" + toB64(new Uint8Array(await new Response(stream).arrayBuffer()));
  } catch {
    return "j" + toB64(new TextEncoder().encode(text));
  }
}

/** The reverse of squeeze. Throws if the code is not one of ours. */
export async function unsqueeze(code: string): Promise<string> {
  const c = code.trim();
  const bytes = fromB64(c.slice(1));
  if (c[0] === "z") return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
  if (c[0] === "j") return new TextDecoder().decode(bytes);
  throw new Error("not a code");
}

// A save or a yard goes about as a code with a mark at the front to know it by, and four letters at the end that show
// whether all of it is there.

function check(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 33) ^ text.charCodeAt(i)) >>> 0;
  return (h % 36 ** 4).toString(36).padStart(4, "0");
}

export const seal = (mark: string, body: string) => `${mark}.${body}.${check(body)}`;

/** Far longer than any code there could be. */
const LONGEST = 20000;

/** What is in the first code with this mark, whatever a message has put round it or into it. If there is none, whether there is a piece of one. */
export function unseal(mark: string, text: string): { body: string } | "none" | "torn" {
  // Quotation marks and line breaks are what messages put in. A code has neither.
  const tight = text.slice(0, LONGEST).replace(/[\s>\u200b-\u200d\ufeff]+/g, "");
  const found = new RegExp(`${mark}\\.([\\w-]+)\\.([0-9a-z]{4})`).exec(tight);
  if (!found) return tight.includes(`${mark}.`) ? "torn" : "none";
  const [, body, sum] = found;
  return check(body) === sum ? { body } : "torn";
}
