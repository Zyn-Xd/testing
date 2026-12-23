import { env } from "./env";
import { Refuse } from "./http";

const COOKIE = "__Host-session";
const HOUR = 3_600_000;
const SESSION = 14 * 24 * HOUR;
const MIN_PASSWORD = 12;

const digest = async (text: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const hash = async (text: string) => hex(await digest(text));

/** Compares digests in full, so timing says nothing about the password. */
async function same(a: string, b: string) {
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  return x.reduce((diff, byte, i) => diff | (byte ^ y[i]), 0) === 0;
}

const readToken = (request: Request) =>
  (request.headers.get("cookie") ?? "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
const cookie = (value: string, seconds: number) => `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${seconds}`;

export async function requireSignIn(request: Request) {
  const token = readToken(request);
  const session = token && (await env.DB.prepare("SELECT 1 AS ok FROM sessions WHERE hash = ? AND exp > ?").bind(await hash(token), Date.now()).first());
  if (!session) throw new Refuse(401, "Please sign in.");
}

export async function signIn(request: Request, password: unknown) {
  const expected = env.ADMIN_PASSWORD;
  if (!expected || expected.length < MIN_PASSWORD) throw new Refuse(503, `The password isn’t set up yet. It needs at least ${MIN_PASSWORD} characters.`);
  await limit(request, "login", { mine: 8, everyone: 300, window: HOUR / 4 });
  if (!(await same(String(password), expected))) throw new Refuse(401, "That password isn’t right.");
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE exp < ?").bind(now),
    env.DB.prepare("INSERT INTO sessions (hash, exp) VALUES (?, ?)").bind(await hash(token), now + SESSION),
  ]);
  return cookie(token, SESSION / 1000);
}

export async function signOut(request: Request) {
  const token = readToken(request);
  if (token) await env.DB.prepare("DELETE FROM sessions WHERE hash = ?").bind(await hash(token)).run();
  return cookie("", 0);
}

/** Counts tries per visitor. The address is stored only as a hash and dropped after a day. */
export async function limit(request: Request, kind: string, max: { mine: number; everyone: number; window: number }) {
  const who = await hash(`${env.ADMIN_PASSWORD ?? ""}|${request.headers.get(env.ADDRESS_HEADER ?? "cf-connecting-ip") ?? "local"}`);
  const now = Date.now();
  const tries = await env.DB.prepare("SELECT count(*) AS total, coalesce(sum(who = ?1), 0) AS mine FROM hits WHERE kind = ?2 AND at > ?3")
    .bind(who, kind, now - max.window)
    .first<{ total: number; mine: number }>();
  if (tries && (tries.mine >= max.mine || tries.total >= max.everyone)) throw new Refuse(429, "Too many tries. Please wait a while and try again.");
  await env.DB.batch([
    env.DB.prepare("INSERT INTO hits (kind, who, at) VALUES (?, ?, ?)").bind(kind, who, now),
    env.DB.prepare("DELETE FROM hits WHERE at < ?").bind(now - 24 * HOUR),
  ]);
}
