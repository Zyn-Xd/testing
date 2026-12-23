/* Codes from an authenticator app (RFC 6238), and one-time recovery codes. Nothing here touches the database, so it can be tested on its own. */

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; // Base32, as authenticator apps expect.
const STEP = 30_000;

export function toBase32(bytes: Uint8Array) {
  let bits = "";
  for (const byte of bytes) bits += byte.toString(2).padStart(8, "0");
  return (bits.match(/.{1,5}/g) ?? []).map((part) => LETTERS[parseInt(part.padEnd(5, "0"), 2)]).join("");
}
function fromBase32(text: string) {
  const bits = [...text].map((letter) => LETTERS.indexOf(letter).toString(2).padStart(5, "0")).join("");
  return Uint8Array.from(bits.match(/.{8}/g) ?? [], (byte) => parseInt(byte, 2));
}

export const newSecret = () => toBase32(crypto.getRandomValues(new Uint8Array(20)));
export const stepAt = (time: number) => Math.floor(time / STEP);

/** The six digits an app shows during one half-minute step. */
export async function codeAt(secret: string, step: number) {
  const key = await crypto.subtle.importKey("raw", fromBase32(secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const counter = new DataView(new ArrayBuffer(8));
  counter.setBigUint64(0, BigInt(step));
  const mac = new DataView(await crypto.subtle.sign("HMAC", key, counter.buffer));
  return String((mac.getUint32(mac.getUint8(19) & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/** Which step a code belongs to, allowing for a clock half a minute out either way. Null when it is wrong. */
export async function stepOf(secret: string, code: string, now: number) {
  for (const step of [stepAt(now), stepAt(now) - 1, stepAt(now) + 1]) if ((await codeAt(secret, step)) === code) return step;
  return null;
}

/** What an authenticator app reads when it opens the link. */
export const appLink = (secret: string, email: string, name: string) => `otpauth://totp/${encodeURIComponent(`${name}:${email}`)}?${new URLSearchParams({ secret, issuer: name })}`;

/** Three groups of four letters: 60 random bits, too many to guess. */
export const newRecoveryCode = () => (toBase32(crypto.getRandomValues(new Uint8Array(8))).slice(0, 12).match(/.{4}/g) ?? []).join("-");
/** Forgives lower case, spaces and missing dashes. Empty when it can't be a recovery code. */
export function tidyRecoveryCode(value: unknown) {
  const letters = typeof value === "string" ? value.slice(0, 60).toUpperCase().replace(/[^A-Z0-9]/g, "") : "";
  return /^[A-Z2-7]{12}$/.test(letters) ? letters : "";
}
