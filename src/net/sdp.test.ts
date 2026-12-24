import { describe, expect, it } from "vitest";
import { grow, mark, passwordIn, shrink } from "./sdp";
import { readCode, writeCode } from "./net";

const PRINT = "56:9F:0C:0B:F1:25:EB:E2:2F:49:19:6C:67:72:36:57:02:A1:8E:47:87:1B:4A:87:1E:F2:AB:C5:63:0E:3D:93";
/** As Chrome writes one, on a home network with both sorts of address. */
const chrome = (setup: string, routes = [
  "a=candidate:3018668621 1 udp 2113937151 24e51e96-0d9f-46a5-908a-6baaa45bedf8.local 40730 typ host generation 0 network-cost 999",
  "a=candidate:301866862 1 udp 2113939711 0c1f9e02-aa9f-4bb5-908a-6baaa45be000.local 40731 typ host generation 0 network-cost 999",
  "a=candidate:842163049 1 udp 1677729535 203.0.113.77 51820 typ srflx raddr 0.0.0.0 rport 0 generation 0 network-cost 999",
  "a=candidate:842163050 1 udp 1677732095 2001:db8:85a3::8a2e:370:7334 51821 typ srflx raddr :: rport 0 generation 0 network-cost 999",
  "a=candidate:1 1 tcp 1518280447 192.168.1.4 9 typ host tcptype active generation 0",
]) => ["v=0", "o=- 3752126393261390705 2 IN IP4 127.0.0.1", "s=-", "t=0 0", "a=group:BUNDLE 0", "a=extmap-allow-mixed", "a=msid-semantic: WMS",
  "m=application 9 UDP/DTLS/SCTP webrtc-datachannel", "c=IN IP4 0.0.0.0", ...routes, "a=ice-ufrag:yBUk", "a=ice-pwd:o5IMdZu/rPuK8Flzs2J72Gww", "a=ice-options:trickle",
  `a=fingerprint:sha-256 ${PRINT}`, `a=setup:${setup}`, "a=mid:0", "a=sctp-port:5000", "a=max-message-size:262144", ""].join("\r\n");
const firefox = chrome("actpass", ["a=candidate:0 1 UDP 2122252543 192.168.1.4 50001 typ host"]).replace("yBUk", "3f9a02bc").replace("o5IMdZu/rPuK8Flzs2J72Gww", "00112233445566778899aabbccddeeff");

describe("a description made small", () => {
  it("keeps the passwords, the fingerprint and the ways in", () => {
    const { sdp, to } = grow(shrink(chrome("actpass"))!);
    expect(to).toBeNull();
    for (const s of [
      "a=ice-ufrag:yBUk\r\n", "a=ice-pwd:o5IMdZu/rPuK8Flzs2J72Gww\r\n", PRINT, "a=setup:actpass",
      " 24e51e96-0d9f-46a5-908a-6baaa45bedf8.local 40730 typ host", " 203.0.113.77 51820 typ srflx",
      " 2001:db8:85a3:0:0:8a2e:370:7334 51821 typ srflx",
    ]) expect(sdp).toContain(s);
    expect(sdp).not.toContain("tcp ");
    for (const m of sdp.matchAll(/udp (\d+)/g)) expect(Number(m[1])).toBeLessThan(2 ** 31);
  });

  it("does the same for what Firefox writes", () => {
    const { sdp } = grow(shrink(firefox)!);
    expect(sdp).toContain("a=ice-ufrag:3f9a02bc\r\na=ice-pwd:00112233445566778899aabbccddeeff\r\n");
    expect(sdp).toContain("192.168.1.4 50001 typ host");
  });

  it("knows which invite a reply is to", () => {
    const { sdp, to } = grow(shrink(chrome("active"), "some password")!);
    expect(to).toBe(mark("some password"));
    expect(sdp).toContain("a=setup:active");
  });

  it("leaves alone what it could not put back", () => {
    expect(shrink(chrome("actpass").replace("a=mid:0", "a=mid:data"))).toBeNull();
    expect(shrink(chrome("actpass").replace("sha-256", "sha-512"))).toBeNull();
    expect(shrink(chrome("actpass", ["a=candidate:1 1 udp 1 some.host.example 5 typ host"]))).toBeNull();
  });

  it("will not take half a code, or one with a slip in it", () => {
    const bytes = shrink(chrome("actpass"))!;
    expect(() => grow(bytes.subarray(0, bytes.length - 5))).toThrow();
    const slip = bytes.slice();
    slip[20] ^= 4;
    expect(() => grow(slip)).toThrow();
  });
});

describe("codes", () => {
  it("are short enough for a QR code, and come back out of a link or a message", async () => {
    const code = await writeCode(chrome("actpass"));
    console.log(`a code with four routes: ${code.length} letters`);
    expect(code.length).toBeLessThan(200);
    for (const text of [code, `  ${code}\n`, `Come and hold the henhouse with me: https://example.com/game/#join=${code}`, `https://example.com/game/#join=${code} see you there`]) {
      expect(passwordIn((await readCode(text)).sdp)).toBe("o5IMdZu/rPuK8Flzs2J72Gww");
    }
    const reply = await writeCode(chrome("active"), "pw");
    expect((await readCode(`https://example.com/#reply=${reply}`)).to).toBe(mark("pw"));
  });

  it("still carry a description of a sort it has not met", async () => {
    const odd = chrome("actpass").replace("a=mid:0", "a=mid:data");
    expect((await readCode(await writeCode(odd))).sdp).toBe(odd);
  });

  it("are nothing else", async () => {
    for (const junk of ["", "hello", "https://example.com/", "c" + "A".repeat(90)]) await expect(readCode(junk)).rejects.toThrow();
  });
});
