import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { email, type Input, items, text } from "../input";
import { hashPassword, hashToken } from "../secrets";
import type { User } from "../types";
import { deviceName } from "./device-name";
import { newPassword } from "./password";
import { mustHaveChanged, save } from "./save";
import { LAST_OWNER_OF } from "./sql";

/** The hash of the session this visit uses. The cookie's name is private to session.ts, so it's repeated here. */
export async function sessionHash(headers: Headers) {
  const token = (headers.get("cookie") ?? "").split(/;\s*/).find((c) => c.startsWith("__Host-studio="))?.slice(14);
  return token ? hashToken(token) : "";
}

/** Notes when a session last opened the account page. The name is there from signing in, but a browser can change its own. */
export const rememberDevice = (hash: string, agent: string | null) =>
  env.DB.prepare("INSERT INTO account_devices (hash, name, seen_at) SELECT hash, ?2, ?3 FROM user_sessions WHERE hash = ?1 ON CONFLICT (hash) DO UPDATE SET name = excluded.name, seen_at = excluded.seen_at").bind(hash, deviceName(agent), Date.now()).run();

/** `id` is the session's hash. It can't be turned back into the cookie, so it's no use for signing in. */
export type DeviceRow = { id: string; name: string | null; seen_at: number | null; expires_at: number };
export const listDevices = async (userId: string) =>
  (await env.DB.prepare("SELECT s.hash AS id, d.name, d.seen_at, s.expires_at FROM user_sessions s LEFT JOIN account_devices d ON d.hash = s.hash WHERE s.user_id = ? AND s.expires_at > ? ORDER BY s.expires_at DESC LIMIT 100").bind(userId, Date.now()).all<DeviceRow>()).results;

export async function signOutDevice(userId: string, id: string) {
  await save([env.DB.prepare("DELETE FROM user_sessions WHERE hash = ? AND user_id = ?").bind(id, userId), mustHaveChanged()], "That device is already signed out.");
}
const signOutOthers = (userId: string, current: string) => env.DB.prepare("DELETE FROM user_sessions WHERE user_id = ? AND hash <> ?").bind(userId, current);
export const signOutOtherDevices = (userId: string, current: string) => signOutOthers(userId, current).run();

export const changeName = (user: User, value: unknown) => env.DB.prepare("UPDATE users SET name = ? WHERE id = ?").bind(text(value, "Your name", 80), user.id).run();

export async function changeEmail(user: User, value: unknown) {
  const address = email(value);
  if (address === user.email) throw new Refuse(409, "That’s already your email address.");
  await save([
    env.DB.prepare("UPDATE users SET email = ?1 WHERE id = ?2 AND NOT EXISTS (SELECT 1 FROM users WHERE email = ?1)").bind(address, user.id),
    mustHaveChanged(),
  ], "That email already has an account.");
}

/** `saved` is the hash that was just checked, so two changes at once can't both win. */
export async function changePassword(user: User, value: unknown, saved: string, current: string) {
  const password = await hashPassword(newPassword(value));
  await save([env.DB.prepare("UPDATE users SET password = ? WHERE id = ? AND password = ?").bind(password, user.id, saved), mustHaveChanged(), signOutOthers(user.id, current)]);
}

type Owned = { handle: string; name: string; people: number };
/** What stands between someone and deleting their account: `blocking` need another owner first, `alone` go with it. */
export async function beforeDeleting(userId: string) {
  const owned = (await env.DB.prepare(`SELECT o.handle, o.name, l.people FROM (${LAST_OWNER_OF}) l JOIN orgs o ON o.id = l.org_id ORDER BY o.name`).bind(userId).all<Owned>()).results;
  return { blocking: owned.filter((o) => o.people > 1), alone: owned.filter((o) => o.people === 1) };
}

/** Deletes the account and the workspaces only they are in. `agreed` lists the workspaces they were warned about. */
export async function deleteAccount(user: User, agreed: unknown) {
  const { blocking, alone } = await beforeDeleting(user.id);
  if (blocking.length) throw new Refuse(409, `Other people are in ${blocking.map((o) => o.name).join(", ")}, and you’re the only owner. Hand it over or delete it first.`);
  const handles = items(agreed, "workspaces", 100).map(String);
  if (alone.some((o) => !handles.includes(o.handle))) throw new Refuse(409, "Your workspaces have changed. Reload this page and read the list again.");
  // Both conditions are checked again here, in case someone joined a workspace in the meantime.
  await save([
    env.DB.prepare(`DELETE FROM orgs WHERE handle IN (SELECT value FROM json_each(?2)) AND id IN (SELECT org_id FROM (${LAST_OWNER_OF}) WHERE people = 1)`).bind(user.id, JSON.stringify(handles)),
    env.DB.prepare(`DELETE FROM users WHERE id = ?1 AND NOT EXISTS (${LAST_OWNER_OF})`).bind(user.id),
    mustHaveChanged(),
  ]);
}

const HISTORY = 5000;
/** Everything kept about a person themselves. Workspace records belong to the workspace, so they aren't in it. */
export async function myData(user: User) {
  const all = async (sql: string, ...values: unknown[]) => (await env.DB.prepare(sql).bind(user.id, ...values).all()).results;
  const time = (rows: Record<string, unknown>[]) => rows.map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, key.endsWith("_at") && typeof value === "number" ? new Date(value).toISOString() : value])));
  const [account, workspaces, models, clients, asks, written, devices, notifications, announcements, invites, history, sentHours, onTheDay, planNotes, lessonsRead, reports, keys] = await Promise.all([
    all("SELECT name, email, created_at FROM users WHERE id = ?"),
    all("SELECT o.name, o.handle, m.role, m.created_at AS joined_at FROM members m JOIN orgs o ON o.id = m.org_id WHERE m.user_id = ?"),
    all("SELECT o.name AS agency, m.name AS model, a.who, a.created_at AS opened_at, a.seen_at FROM model_accounts a JOIN orgs o ON o.id = a.org_id JOIN models m ON m.id = a.model_id WHERE a.user_id = ?"),
    all("SELECT o.name AS agency, c.name AS client, a.created_at AS opened_at, a.seen_at FROM client_accounts a JOIN orgs o ON o.id = a.org_id JOIN clients c ON c.id = a.client_id WHERE a.user_id = ?"),
    all("SELECT o.name AS agency, x.kind, x.title, x.starts_on, x.ends_on, x.place, x.details, x.budget, x.state, x.reply, x.created_at FROM client_asks x JOIN orgs o ON o.id = x.org_id WHERE x.user_id = ?"),
    all("SELECT o.name AS agency, t.subject, l.body, l.created_at FROM talk_lines l JOIN talks t ON t.id = l.talk_id JOIN orgs o ON o.id = l.org_id WHERE l.user_id = ? AND l.side = 'them' ORDER BY l.created_at"),
    all("SELECT d.name, d.seen_at, s.expires_at FROM user_sessions s LEFT JOIN account_devices d ON d.hash = s.hash WHERE s.user_id = ?"),
    all("SELECT o.name AS workspace, n.text, n.created_at, n.read_at FROM team_notices n JOIN orgs o ON o.id = n.org_id WHERE n.user_id = ? ORDER BY n.created_at"),
    all("SELECT o.name AS workspace, a.title, a.body, a.created_at FROM team_announcements a JOIN orgs o ON o.id = a.org_id JOIN members m ON m.org_id = o.id AND m.user_id = a.user_id WHERE a.user_id = ? ORDER BY a.created_at"),
    all("SELECT o.name AS workspace, i.email, i.role, i.created_at, i.expires_at FROM team_invites i JOIN orgs o ON o.id = i.org_id JOIN members m ON m.org_id = o.id AND m.user_id = i.created_by WHERE i.created_by = ? ORDER BY i.created_at"),
    all("SELECT o.name AS workspace, a.action, a.subject, a.created_at FROM activity a JOIN orgs o ON o.id = a.org_id JOIN members m ON m.org_id = o.id AND m.user_id = a.user_id WHERE a.user_id = ? ORDER BY a.created_at DESC LIMIT ?", HISTORY),
    all("SELECT o.name AS agency, m.name AS model, j.title AS job, s.day, s.starts, s.ends, s.break_minutes, s.note, s.state, s.reply, s.created_at FROM sent_hours s JOIN orgs o ON o.id = s.org_id JOIN models m ON m.id = s.model_id JOIN jobs j ON j.id = s.job_id WHERE s.user_id = ? ORDER BY s.created_at"),
    all("SELECT o.name AS agency, m.name AS model, j.title AS job, k.day, k.step, k.clock, k.created_at FROM shoot_marks k JOIN orgs o ON o.id = k.org_id JOIN models m ON m.id = k.model_id JOIN jobs j ON j.id = k.job_id WHERE k.user_id = ? AND k.by_agency = 0 ORDER BY k.created_at"),
    all("SELECT o.name AS agency, m.name AS model, n.body, n.created_at FROM training_notes n JOIN orgs o ON o.id = n.org_id JOIN models m ON m.id = n.model_id WHERE n.user_id = ? AND n.side = 'model' ORDER BY n.created_at"),
    all("SELECT o.name AS agency, g.title AS guide, l.title AS lesson, d.done_at, d.best AS best_result, d.best_of AS questions, d.tries FROM training_done d JOIN training_lessons l ON l.id = d.lesson_id JOIN training_guides g ON g.id = l.guide_id JOIN orgs o ON o.id = d.org_id WHERE d.user_id = ? ORDER BY d.done_at"),
    all("SELECT o.name AS workspace, r.name, r.query AS choices, r.shared, r.created_at FROM own_reports r JOIN orgs o ON o.id = r.org_id JOIN members m ON m.org_id = o.id AND m.user_id = r.user_id WHERE r.user_id = ? ORDER BY r.created_at"),
    all("SELECT o.name AS workspace, k.name, k.scopes AS can_read, k.expires_on, k.used_at, k.created_at FROM api_keys k JOIN orgs o ON o.id = k.org_id WHERE k.user_id = ? ORDER BY k.created_at"),
  ]);
  return { made_at: new Date().toISOString(), account: time(account)[0], workspaces: time(workspaces), model_accounts: time(models), client_accounts: time(clients), client_requests: time(asks), messages: time(written), training_notes: time(planNotes), lessons_read: time(lessonsRead), hours_sent: time(sentHours), said_on_the_day: time(onTheDay), devices: time(devices), notifications: time(notifications), announcements: time(announcements), invites: time(invites), saved_reports: time(reports), keys_for_programs: time(keys), history: time(history), history_note: `The newest ${HISTORY} lines, from workspaces you’re still in.` };
}
