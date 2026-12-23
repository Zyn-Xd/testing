import { limit } from "../../server/auth";
import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { hashPassword, hashToken } from "../secrets";
import type { User } from "../types";
import { newRecoveryCode, newSecret, stepOf, tidyRecoveryCode } from "./codes";
import { newPassword } from "./password";
import { mustHaveChanged, save } from "./save";

/* Recovery codes, two-step sign-in, and choosing a new password without the old one. */

const CODES = 10;
const WRONG = "That code isn’t right.";
const hashCode = (userId: string, code: string) => hashToken(`recovery|${userId}|${code}`);

export type Safety = { codesLeft: number; twoStep: boolean };
export async function getSafety(userId: string): Promise<Safety> {
  const row = await env.DB.prepare("SELECT (SELECT count(*) FROM recovery_codes WHERE user_id = ?1 AND used_at IS NULL) AS codes, EXISTS (SELECT 1 FROM two_step WHERE user_id = ?1 AND on_at IS NOT NULL) AS two").bind(userId).first<{ codes: number; two: number }>();
  return { codesLeft: row?.codes ?? 0, twoStep: row?.two === 1 };
}

/** Makes a fresh set and ends the old one. This is the only time the codes can be read. */
export async function makeRecoveryCodes(userId: string) {
  const codes = Array.from({ length: CODES }, newRecoveryCode);
  const hashes = await Promise.all(codes.map((code) => hashCode(userId, tidyRecoveryCode(code))));
  await env.DB.batch([
    env.DB.prepare("DELETE FROM recovery_codes WHERE user_id = ?").bind(userId),
    env.DB.prepare("INSERT INTO recovery_codes (hash, user_id, created_at) SELECT value, ?, ? FROM json_each(?)").bind(userId, Date.now(), JSON.stringify(hashes)),
  ]);
  return codes;
}
/** Marks a code as used and says whether it was good. Two tries at once can't both win. */
const spend = async (userId: string, code: string) =>
  Boolean(code && (await env.DB.prepare("UPDATE recovery_codes SET used_at = ? WHERE hash = ? AND user_id = ? AND used_at IS NULL RETURNING hash").bind(Date.now(), await hashCode(userId, code), userId).first()));

/** Starts setting up an app. Nothing changes for signing in until a code from it has been checked. */
export async function startTwoStep(userId: string) {
  const secret = newSecret();
  const saved = await env.DB.prepare("INSERT INTO two_step (user_id, secret) VALUES (?, ?) ON CONFLICT (user_id) DO UPDATE SET secret = excluded.secret, last_step = 0 WHERE on_at IS NULL RETURNING user_id").bind(userId, secret).first();
  if (!saved) throw new Refuse(409, "Two-step sign-in is already on.");
  return secret;
}
export async function turnOnTwoStep(request: Request, userId: string, code: unknown) {
  await limit(request, `code-${userId}`, { mine: 10, everyone: 20, window: 900_000 });
  const row = await env.DB.prepare("SELECT secret FROM two_step WHERE user_id = ? AND on_at IS NULL").bind(userId).first<{ secret: string }>();
  if (!row) throw new Refuse(409, "Start again: this set-up has ended.");
  const step = await stepOf(row.secret, String(code ?? "").replace(/\s/g, ""), Date.now());
  if (step === null) throw new Refuse(400, `${WRONG} Check that the clock on your phone is set automatically.`);
  await save([env.DB.prepare("UPDATE two_step SET on_at = ?, last_step = ? WHERE user_id = ? AND on_at IS NULL AND secret = ?").bind(Date.now(), step, userId, row.secret), mustHaveChanged()]);
}
export const turnOffTwoStep = (userId: string) => env.DB.prepare("DELETE FROM two_step WHERE user_id = ?").bind(userId).run();

/** After a correct password: true when nothing more is needed, false when a code has to be asked for. A wrong code is refused. */
export async function secondStep(request: Request, userId: string, given: unknown) {
  const row = await env.DB.prepare("SELECT secret FROM two_step WHERE user_id = ? AND on_at IS NOT NULL").bind(userId).first<{ secret: string }>();
  if (!row) return true;
  const code = typeof given === "string" ? given.trim().slice(0, 60) : "";
  if (!code) return false;
  await limit(request, `code-${userId}`, { mine: 10, everyone: 20, window: 900_000 });
  const step = await stepOf(row.secret, code.replace(/\s/g, ""), Date.now());
  // Each code works once, so one read over a shoulder is no use.
  if (step !== null && (await env.DB.prepare("UPDATE two_step SET last_step = ?1 WHERE user_id = ?2 AND last_step < ?1 RETURNING user_id").bind(step, userId).first())) return true;
  if (await spend(userId, tidyRecoveryCode(code))) return true;
  throw new Refuse(401, step === null ? WRONG : "That code has been used. Wait for the next one.");
}

/** Chooses a new password with a recovery code, and signs every device out. It never signs anyone in, so two-step sign-in still applies. */
export async function recover(request: Request, input: Record<string, unknown>) {
  await limit(request, "recover", { mine: 8, everyone: 300, window: 900_000 });
  const password = await hashPassword(newPassword(input.next)); // Done first, so an unknown email takes as long as a known one.
  const user = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(String(input.email ?? "").trim().toLowerCase()).first<Pick<User, "id">>();
  if (!user || !(await spend(user.id, tidyRecoveryCode(input.code)))) throw new Refuse(401, "That email and recovery code don’t match, or the code has been used.");
  await env.DB.batch([
    env.DB.prepare("UPDATE users SET password = ? WHERE id = ?").bind(password, user.id),
    env.DB.prepare("DELETE FROM user_sessions WHERE user_id = ?").bind(user.id),
  ]);
}
