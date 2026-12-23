const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const unhex = (text: string) => Uint8Array.from(text.match(/../g) ?? [], (pair) => parseInt(pair, 16));

export const newId = () => crypto.randomUUID();
/** A secret for a cookie or a private link. Store only its hash. */
export const newToken = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export const hashToken = async (token: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))));

const ROUNDS = 100_000; // The most Cloudflare Workers allow.
async function stretch(password: string, salt: Uint8Array<ArrayBuffer>, rounds: number) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: rounds }, key, 256));
}
export async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `${ROUNDS}.${hex(salt)}.${hex(await stretch(password, salt, ROUNDS))}`;
}
/** Takes as long for an unknown account as for a wrong password, so timing doesn't show which emails exist. */
export async function checkPassword(password: string, saved: string | undefined) {
  const [rounds, salt, expected] = (saved ?? `${ROUNDS}.${"00".repeat(16)}.${"00".repeat(32)}`).split(".");
  const [a, b] = [await stretch(password, unhex(salt), Number(rounds)), unhex(expected)];
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) === 0 && saved !== undefined;
}
