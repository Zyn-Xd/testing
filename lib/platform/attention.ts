import { env } from "../server/env";
import { addDays, datesText, shortDay, todayIn } from "./bookings/days";
import { feesOk } from "./contracts/access";
import { numberText } from "./money/sums";
import { can, type Permission } from "./permissions";
import { type CheckKind, checkNames } from "./models/check-names";
import type { Member } from "./types";

export type Waiting = { id: string; name: string; note: string; path: string; late: boolean };
export type WaitingGroup = { key: string; title: string; why: string; items: Waiting[]; more: boolean };

const EACH = 10;
const OPTION_DAYS = 3;
const SIGNING_DAYS = 7;
const ENDING_DAYS = 30;
const CASTING_DAYS = 5;
const MEMO_DAYS = 7;

type Row = { id: string; name: string; note: string | null; day: string | null; day_to: string | null; client_id: string | null; number: number | null };
type Rule = { key: string; needs: Permission; title: string; why: string; sql: string; until?: number; read: (row: Row, today: string) => Waiting };

const about = (row: Row, words: string) => [row.note, words].filter(Boolean).join(", ");
const columns = (extra: Partial<Record<keyof Row, string>>) => (["id", "name", "note", "day", "day_to", "client_id", "number"] as const).map((name) => `${extra[name] ?? "NULL"} AS ${name}`).join(", ");
const job = { id: "j.id", name: "j.title", note: "c.name", day: "j.starts_on", day_to: "j.ends_on" };
const jobs = "FROM jobs j LEFT JOIN clients c ON c.id = j.client_id AND c.org_id = j.org_id";

// In each: ?1 is the workspace, ?2 today, ?3 the last day that counts, ?4 whether this person may see fees.
const rules: Rule[] = [
  {
    key: "invoices", needs: "money", title: "Overdue invoices", why: "The day to pay has passed and money is still owed.",
    sql: `SELECT ${columns({ id: "id", name: "bill_name", day: "due_on", number: "number" })} FROM money_invoices WHERE org_id = ?1 AND state = 'issued' AND balance > 0 AND due_on < ?2 ORDER BY due_on, number`,
    read: (row) => ({ id: row.id, name: row.name, note: `${numberText("invoice", row.number)}, due ${shortDay(row.day!)}`, path: `money/documents/${row.id}`, late: true }),
  },
  {
    key: "credit", needs: "money", title: "Clients over their credit limit", why: "They owe more than you agreed to let them. Chase it before you take on more.",
    sql: `SELECT ${columns({ id: "k.client_id", name: "c.name" })} FROM client_credit k JOIN clients c ON c.id = k.client_id JOIN orgs o ON o.id = k.org_id WHERE k.org_id = ?1 AND c.status <> 'archived' AND k.credit_limit < (SELECT coalesce(sum(i.balance), 0) FROM money_invoices i WHERE i.org_id = ?1 AND i.state = 'issued' AND i.balance > 0 AND i.currency = o.currency AND (i.client_id = k.client_id OR i.client_id IN (SELECT from_id FROM client_merges WHERE into_id = k.client_id))) ORDER BY c.name, c.id`,
    read: (row) => ({ id: row.id, name: row.name, note: "", path: "money/credit", late: false }),
  },
  {
    key: "repeats", needs: "money", title: "Invoices to send again", why: "They repeat, and the next one is due. Open it to make the draft.",
    sql: `SELECT ${columns({ id: "d.id", name: "d.bill_name", day: "r.next_on", number: "d.number" })} FROM money_repeats r JOIN money_documents d ON d.id = r.invoice_id AND d.org_id = r.org_id WHERE r.org_id = ?1 AND r.next_on <= ?2 AND d.state = 'issued' ORDER BY r.next_on, d.number`,
    read: (row, today) => ({ id: row.id, name: row.name, note: `${numberText("invoice", row.number)}, due ${shortDay(row.day!)}`, path: `money/documents/${row.id}`, late: row.day! < today }),
  },
  {
    key: "options", needs: "read", title: "Options running out", why: `They end within ${OPTION_DAYS} days, or already have. Confirm, extend or cancel.`, until: OPTION_DAYS,
    sql: `SELECT ${columns({ ...job, day: "d.option_until" })} ${jobs} JOIN booking_details d ON d.job_id = j.id AND d.org_id = j.org_id WHERE j.org_id = ?1 AND j.status = 'option' AND d.option_until <= ?3 ORDER BY d.option_until, j.id`,
    read: (row, today) => ({ id: row.id, name: row.name, note: about(row, `${row.day! < today ? "ended" : "ends"} ${shortDay(row.day!)}`), path: `bookings/${row.id}`, late: row.day! < today }),
  },
  {
    key: "memos", needs: "money", title: "Deal memos without a yes", why: `The job starts within ${MEMO_DAYS} days, and the model hasn’t answered or turned it down.`, until: MEMO_DAYS,
    sql: `SELECT ${columns({ id: "x.id", name: "j.title", note: "m.name", day: "j.starts_on", client_id: "j.id", number: "x.answer IS NOT NULL" })} FROM deal_memos x JOIN jobs j ON j.id = x.job_id AND j.org_id = x.org_id JOIN job_models f ON f.job_id = x.job_id AND f.model_id = x.model_id JOIN models m ON m.id = x.model_id
      WHERE x.org_id = ?1 AND x.withdrawn_at IS NULL AND x.answer IS NOT 'yes' AND j.status IN ('enquiry', 'option', 'confirmed') AND j.starts_on BETWEEN ?2 AND ?3
      AND NOT EXISTS (SELECT 1 FROM deal_memos n WHERE n.job_id = x.job_id AND n.model_id = x.model_id AND n.withdrawn_at IS NULL AND n.rowid > x.rowid) ORDER BY j.starts_on, m.name`,
    read: (row) => ({ id: row.id, name: row.name, note: about(row, `${row.number ? "turned down" : "no answer yet"}, starts ${shortDay(row.day!)}`), path: `bookings/${row.client_id}/memos`, late: Boolean(row.number) }),
  },
  {
    key: "consents", needs: "money", title: "Image permissions running out", why: "After the last day the picture or digital copy can’t be used that way. Ask again if you still need it.", until: 30,
    sql: `SELECT ${columns({ id: "x.id", name: "m.name", note: "x.who", day: "x.until", client_id: "m.id", number: "0" })} FROM model_consents x JOIN models m ON m.id = x.model_id AND m.org_id = x.org_id WHERE x.org_id = ?1 AND x.answer = 'yes' AND x.ended_at IS NULL AND x.until BETWEEN ?2 AND ?3 AND m.status <> 'archived' ORDER BY x.until, m.name`,
    read: (row) => ({ id: row.id, name: row.name, note: about(row, `ends ${shortDay(row.day!)}`), path: `models/${row.client_id}/consents`, late: false }),
  },
  {
    key: "claims", needs: "money", title: "Models’ costs to answer", why: "They paid for something and ask you to pay it back.",
    sql: `SELECT ${columns({ id: "x.id", name: "m.name", note: "x.what", day: "x.spent_on" })} FROM model_claims x JOIN models m ON m.id = x.model_id WHERE x.org_id = ?1 AND x.state = 'waiting' ORDER BY x.spent_on, x.id`,
    read: (row) => ({ id: row.id, name: row.name, note: about(row, shortDay(row.day!)), path: "money/claims", late: false }),
  },
  {
    key: "repay", needs: "money", title: "Models to pay back", why: "You agreed to pay these costs back, and they aren’t marked as paid.",
    sql: `SELECT ${columns({ id: "x.id", name: "m.name", note: "x.what", day: "x.spent_on" })} FROM model_claims x JOIN models m ON m.id = x.model_id WHERE x.org_id = ?1 AND x.state = 'agreed' ORDER BY x.spent_on, x.id`,
    read: (row) => ({ id: row.id, name: row.name, note: about(row, shortDay(row.day!)), path: "money/claims?state=agreed", late: false }),
  },
  {
    key: "stays", needs: "money", title: "Stays without the price told", why: "They begin within 7 days. Tell the model what a night costs before they arrive, then note the day.", until: 7,
    sql: `SELECT ${columns({ id: "s.id", name: "m.name", note: "a.name", day: "s.from_on", client_id: "a.id" })} FROM apartment_stays s JOIN apartments a ON a.id = s.apartment_id JOIN models m ON m.id = s.model_id WHERE s.org_id = ?1 AND s.told_on IS NULL AND s.night_price > 0 AND s.from_on BETWEEN ?2 AND ?3 ORDER BY s.from_on, m.name`,
    read: (row) => ({ id: row.id, name: row.name, note: about(row, `from ${shortDay(row.day!)}`), path: `apartments/${row.client_id}`, late: false }),
  },
  {
    key: "castings", needs: "read", title: "Casting deadlines", why: `Open castings the client wants answers for within ${CASTING_DAYS} days, or that are late. Close them once they’re settled.`, until: CASTING_DAYS,
    sql: `SELECT ${columns({ id: "k.id", name: "k.title", note: "c.name", day: "k.deadline" })} FROM castings k LEFT JOIN clients c ON c.id = k.client_id AND c.org_id = k.org_id WHERE k.org_id = ?1 AND k.status = 'open' AND k.deadline <= ?3 ORDER BY k.deadline, k.id`,
    read: (row, today) => ({ id: row.id, name: row.name, note: about(row, `${row.day! < today ? "was due" : "due"} ${shortDay(row.day!)}`), path: `castings/${row.id}`, late: row.day! < today }),
  },
  {
    key: "finished", needs: "write", title: "Bookings to mark as done", why: "The last day has passed but they are still confirmed.",
    sql: `SELECT ${columns(job)} ${jobs} WHERE j.org_id = ?1 AND j.status = 'confirmed' AND coalesce(j.ends_on, j.starts_on) < ?2 ORDER BY j.starts_on, j.id`,
    read: (row) => ({ id: row.id, name: row.name, note: about(row, datesText(row.day, row.day_to)), path: `bookings/${row.id}`, late: false }),
  },
  {
    key: "billing", needs: "money", title: "Done but not invoiced", why: "These have fees and no invoice yet.",
    sql: `SELECT ${columns(job)} ${jobs} WHERE j.org_id = ?1 AND j.status = 'done' AND EXISTS (SELECT 1 FROM job_models f WHERE f.job_id = j.id AND f.org_id = j.org_id AND f.fee > 0)
      AND NOT EXISTS (SELECT 1 FROM money_documents i WHERE i.org_id = j.org_id AND i.kind = 'invoice' AND i.state <> 'void' AND (i.job_id = j.id OR i.from_job_id = j.id)) ORDER BY j.starts_on, j.id`,
    read: (row) => ({ id: row.id, name: row.name, note: about(row, datesText(row.day, row.day_to)), path: `bookings/${row.id}`, late: false }),
  },
  {
    key: "runs", needs: "money", title: "Pay runs to approve", why: "Someone other than the person who saved it has to look before it’s paid.",
    sql: `SELECT ${columns({ id: "r.id", name: "r.reference", note: "'saved by ' || coalesce(u.name, 'someone who has left')" })} FROM pay_runs r JOIN pay_rules p ON p.org_id = r.org_id AND p.second_person = 1 LEFT JOIN users u ON u.id = r.saved_by
      WHERE r.org_id = ?1 AND r.state = 'draft' AND r.approved_version IS NOT r.version AND EXISTS (SELECT 1 FROM pay_run_lines l WHERE l.run_id = r.id) ORDER BY r.updated_at, r.id`,
    read: (row) => ({ id: row.id, name: row.name, note: row.note ?? "", path: `money/runs/${row.id}`, late: false }),
  },
  {
    key: "signing", needs: "read", title: "Contracts waiting to be signed", why: `The day to sign by is within ${SIGNING_DAYS} days, or has passed.`, until: SIGNING_DAYS,
    sql: `SELECT ${columns({ id: "id", name: "title", day: "sign_by" })} FROM contract_documents WHERE org_id = ?1 AND (fees = 0 OR ?4 = 1) AND status = 'sent' AND sign_by <= ?3 ORDER BY sign_by, id`,
    read: (row, today) => ({ id: row.id, name: row.name, note: `Sign by ${shortDay(row.day!)}`, path: `contracts/${row.id}`, late: row.day! < today }),
  },
  {
    key: "ending", needs: "read", title: "Contracts ending soon", why: `They end within ${ENDING_DAYS} days.`, until: ENDING_DAYS,
    sql: `SELECT ${columns({ id: "id", name: "title", day: "ends_on" })} FROM contract_documents WHERE org_id = ?1 AND (fees = 0 OR ?4 = 1) AND status = 'completed' AND ends_on BETWEEN ?2 AND ?3 ORDER BY ends_on, id`,
    read: (row) => ({ id: row.id, name: row.name, note: `Ends ${shortDay(row.day!)}`, path: `contracts/${row.id}`, late: false }),
  },
  {
    key: "usage", needs: "read", title: "Usage ending", why: `The client’s right to use the pictures ends within ${ENDING_DAYS} days, or ended in the last ${ENDING_DAYS}. Offer to renew it, or check they’ve stopped.`, until: ENDING_DAYS,
    sql: `SELECT ${columns({ ...job, day: "d.usage_until" })} ${jobs} JOIN booking_details d ON d.job_id = j.id AND d.org_id = j.org_id WHERE j.org_id = ?1 AND j.status IN ('confirmed', 'done') AND d.usage_until BETWEEN date(?2, '-${ENDING_DAYS} days') AND ?3 ORDER BY d.usage_until, j.id`,
    read: (row, today) => ({ id: row.id, name: row.name, note: about(row, `${row.day! < today ? "ended" : "ends"} ${shortDay(row.day!)}`), path: `bookings/${row.id}`, late: row.day! < today }),
  },
  {
    key: "files", needs: "write", title: "Files running out", why: `IDs, permits and other files that end within ${ENDING_DAYS} days, or already have.`, until: ENDING_DAYS,
    sql: `SELECT ${columns({ id: "f.id", name: "f.name", note: "coalesce(m.name, c.name, j.title)", day: "f.expires_on", client_id: "CASE WHEN f.model_id IS NOT NULL THEN 'models/' || f.model_id WHEN f.client_id IS NOT NULL THEN 'clients/' || f.client_id ELSE 'bookings/' || f.job_id END" })}
      FROM files f LEFT JOIN models m ON m.id = f.model_id LEFT JOIN clients c ON c.id = f.client_id LEFT JOIN jobs j ON j.id = f.job_id WHERE f.org_id = ?1 AND f.money <= ?4 AND f.expires_on <= ?3 AND coalesce(m.status, '') <> 'archived' ORDER BY f.expires_on, f.id`,
    read: (row, today) => ({ id: row.id, name: row.name, note: about(row, `${row.day! < today ? "ran out" : "ends"} ${shortDay(row.day!)}`), path: row.client_id!, late: row.day! < today }),
  },
  {
    key: "checks", needs: "write", title: "Model checks running out", why: `They stop counting within ${ENDING_DAYS} days, or already have.`, until: ENDING_DAYS,
    sql: `SELECT ${columns({ id: "k.model_id || k.kind", name: "m.name", note: "k.kind", day: "k.until", client_id: "k.model_id" })} FROM model_checks k JOIN models m ON m.id = k.model_id AND m.org_id = k.org_id WHERE k.org_id = ?1 AND k.until <= ?3 AND m.status <> 'archived' ORDER BY k.until, m.name`,
    read: (row, today) => ({ id: row.id, name: row.name, note: `${checkNames[row.note as CheckKind]}, ${row.day! < today ? "ended" : "ends"} ${shortDay(row.day!)}`, path: `models/${row.client_id}`, late: row.day! < today }),
  },
  {
    key: "consent", needs: "write", title: "Under-18s without a guardian’s consent", why: "Nobody has noted it on their page.",
    sql: `SELECT ${columns({ id: "m.id", name: "m.name" })} FROM models m JOIN model_details d ON d.model_id = m.id AND d.org_id = m.org_id WHERE m.org_id = ?1 AND m.status = 'active' AND d.born_on > date(?2, '-18 years')
      AND NOT EXISTS (SELECT 1 FROM model_checks k WHERE k.model_id = m.id AND k.org_id = m.org_id AND k.kind = 'guardian') ORDER BY m.name, m.id`,
    read: (row) => ({ id: row.id, name: row.name, note: "", path: `models/${row.id}`, late: false }),
  },
  {
    key: "adults", needs: "write", title: "Models turning 18", why: `Within ${ENDING_DAYS} days. From that day their measurements and digitals show wherever you share them, so ask what they agree to.`, until: ENDING_DAYS,
    sql: `SELECT ${columns({ id: "m.id", name: "m.name", day: "date(d.born_on, '+18 years')" })} FROM models m JOIN model_details d ON d.model_id = m.id AND d.org_id = m.org_id WHERE m.org_id = ?1 AND m.status <> 'archived' AND date(d.born_on, '+18 years') BETWEEN ?2 AND ?3 ORDER BY d.born_on, m.id`,
    read: (row) => ({ id: row.id, name: row.name, note: `18 on ${shortDay(row.day!)}`, path: `models/${row.id}`, late: false }),
  },
  {
    key: "tasks", needs: "read", title: "Client tasks due", why: "Due today or earlier.",
    sql: `SELECT ${columns({ id: "t.id", name: "t.title", note: "c.name", day: "t.due_on", client_id: "t.client_id" })} FROM client_tasks t JOIN clients c ON c.id = t.client_id AND c.org_id = t.org_id WHERE t.org_id = ?1 AND t.done_at IS NULL AND t.due_on <= ?2 ORDER BY t.due_on, t.id`,
    read: (row, today) => ({ id: row.id, name: row.name, note: about(row, `due ${shortDay(row.day!)}`), path: `clients/${row.client_id}`, late: row.day! < today }),
  },
  {
    key: "messages", needs: "manage", title: "Website messages to answer", why: "Sent from your website’s contact form.",
    sql: `SELECT ${columns({ id: "id", name: "name", note: "company" })} FROM site_messages WHERE org_id = ?1 AND status = 'open' ORDER BY created_at, id`,
    read: (row) => ({ id: row.id, name: row.name, note: row.note ?? "", path: "site/messages", late: false }),
  },
  {
    key: "talks", needs: "write", title: "Messages to answer", why: "They wrote last. Answer, or put the conversation away.",
    sql: `SELECT ${columns({ id: "t.id", name: "coalesce(m.name, c.name)", note: "t.subject" })} FROM talks t LEFT JOIN models m ON m.id = t.model_id LEFT JOIN clients c ON c.id = t.client_id WHERE t.org_id = ?1 AND t.closed_at IS NULL AND t.last_side = 'them' AND t.money <= ?4 ORDER BY t.last_at, t.id`,
    read: (row) => ({ id: row.id, name: row.name, note: row.note ?? "", path: `inbox/${row.id}`, late: false }),
  },
  {
    key: "training", needs: "write", title: "Guides past their day", why: "These models had a day to finish reading by. No rush: a reminder or a friendly word is enough.",
    sql: `SELECT ${columns({ id: "x.id", name: "m.name", note: "g.title", day: "x.finish_by", client_id: "g.id" })} FROM training_given x JOIN models m ON m.id = x.model_id AND m.status <> 'archived' JOIN training_guides g ON g.id = x.guide_id AND g.state = 'published' WHERE x.org_id = ?1 AND x.finished_at IS NULL AND x.finish_by < ?2 AND EXISTS (SELECT 1 FROM model_accounts a WHERE a.model_id = m.id) ORDER BY x.finish_by, m.name, x.id`,
    read: (row) => ({ id: row.id, name: row.name, note: about(row, `by ${shortDay(row.day!)}`), path: `training/${row.client_id}/people`, late: false }),
  },
  {
    key: "asks", needs: "write", title: "Asked by clients", why: "They want a booking, or held dates confirmed or let go.",
    sql: `SELECT ${columns({ id: "x.id", name: "c.name", note: "x.title", day: "x.starts_on" })} FROM client_asks x JOIN clients c ON c.id = x.client_id WHERE x.org_id = ?1 AND x.state = 'waiting' ORDER BY x.created_at, x.id`,
    read: (row) => ({ id: row.id, name: row.name, note: row.day ? about(row, shortDay(row.day)) : (row.note ?? ""), path: "clients/asks", late: false }),
  },
  {
    key: "sent", needs: "write", title: "Sent by models", why: "New photos, details or measurements from their accounts. Nothing changes until you say yes.",
    sql: `SELECT ${columns({ id: "m.id", name: "m.name", number: "count(*)" })} FROM (SELECT model_id, created_at FROM model_offers WHERE org_id = ?1 UNION ALL SELECT model_id, created_at FROM model_updates WHERE org_id = ?1) x JOIN models m ON m.id = x.model_id GROUP BY m.id, m.name ORDER BY min(x.created_at), m.id`,
    read: (row) => ({ id: row.id, name: row.name, note: row.number === 1 ? "1 thing to look at" : `${row.number} things to look at`, path: "models/updates", late: false }),
  },
  {
    key: "hours", needs: "write", title: "Hours to agree", why: "Models sent the hours they worked. They count once you agree.",
    sql: `SELECT ${columns({ id: "x.id", name: "m.name", note: "j.title", day: "x.day" })} FROM sent_hours x JOIN models m ON m.id = x.model_id JOIN jobs j ON j.id = x.job_id WHERE x.org_id = ?1 AND x.state IN ('waiting', 'saving') ORDER BY x.day, m.name, x.id`,
    read: (row) => ({ id: row.id, name: row.name, note: about(row, shortDay(row.day!)), path: "bookings/hours", late: false }),
  },
  {
    key: "applications", needs: "write", title: "People who applied to join", why: "Sent from your website’s application form. Nobody has looked at them yet.",
    sql: `SELECT ${columns({ id: "id", name: "name", note: "city" })} FROM applications WHERE org_id = ?1 AND status = 'new' AND stage = '' ORDER BY created_at, id`,
    read: (row) => ({ id: row.id, name: row.name, note: row.note ?? "", path: "models/applications", late: false }),
  },
  {
    key: "outcomes", needs: "write", title: "Appointments to follow up", why: "They were in the last two weeks, and nobody has noted how they went.",
    sql: `SELECT ${columns({ id: "a.id", name: "m.name", note: "c.name", day: "a.day" })} FROM appointments a JOIN models m ON m.id = a.model_id LEFT JOIN clients c ON c.id = a.client_id WHERE a.org_id = ?1 AND a.result = '' AND a.day < ?2 AND a.day >= date(?2, '-14 days') ORDER BY a.day, a.starts, a.id`,
    read: (row) => ({ id: row.id, name: row.name, note: about(row, shortDay(row.day!)), path: `appointments?from=${row.day}`, late: false }),
  },
  {
    key: "tests", needs: "write", title: "Test shoots to settle", why: "They’re within 7 days and something is missing: who takes the pictures, or how they can be used.", until: 7,
    sql: `SELECT ${columns({ id: "s.id", name: "s.title", day: "s.day" })} FROM test_shoots s WHERE s.org_id = ?1 AND s.status = 'planned' AND s.day BETWEEN ?2 AND ?3 AND (s.use_agreed = '' OR NOT EXISTS (SELECT 1 FROM test_shoot_creatives t WHERE t.shoot_id = s.id)) ORDER BY s.day, s.id`,
    read: (row) => ({ id: row.id, name: row.name, note: shortDay(row.day!), path: `tests/${row.id}`, late: false }),
  },
  {
    key: "pictures", needs: "write", title: "Test pictures still to come", why: "The day they were due has passed.",
    sql: `SELECT ${columns({ id: "s.id", name: "s.title", day: "s.pictures_due" })} FROM test_shoots s WHERE s.org_id = ?1 AND s.status <> 'cancelled' AND s.pictures_in IS NULL AND s.pictures_due < ?2 ORDER BY s.pictures_due, s.id`,
    read: (row) => ({ id: row.id, name: row.name, note: `due ${shortDay(row.day!)}`, path: `tests/${row.id}`, late: true }),
  },
  {
    key: "scouted", needs: "write", title: "Scouting to follow up", why: "The next step you wrote down is due.",
    sql: `SELECT ${columns({ id: "id", name: "name", note: "nullif(next_what, '')", day: "next_on" })} FROM scouted WHERE org_id = ?1 AND model_id IS NULL AND next_on <= ?2 ORDER BY next_on, id`,
    read: (row, today) => ({ id: row.id, name: row.name, note: about(row, `due ${shortDay(row.day!)}`), path: `scouting/${row.id}`, late: row.day! < today }),
  },
  {
    key: "meetings", needs: "write", title: "People to meet", why: "Meetings agreed for the next 7 days, and past ones still without an answer.", until: 7,
    sql: `SELECT ${columns({ id: "id", name: "name", note: "meet_at", day: "meet_on" })} FROM applications WHERE org_id = ?1 AND status = 'new' AND stage = 'meeting' AND meet_on <= ?3 ORDER BY meet_on, meet_at, id`,
    read: (row, today) => ({ id: row.id, name: row.name, note: `${shortDay(row.day!)}${row.note ? ` at ${row.note}` : ""}`, path: "models/applications?stage=meeting", late: row.day! < today }),
  },
  {
    key: "ages", needs: "write", title: "Models without a date of birth", why: "Add it, so under-18s get the right protection.",
    sql: `SELECT ${columns({ id: "m.id", name: "m.name" })} FROM models m LEFT JOIN model_details d ON d.model_id = m.id AND d.org_id = m.org_id WHERE m.org_id = ?1 AND m.status = 'active' AND d.born_on IS NULL ORDER BY m.name, m.id`,
    read: (row) => ({ id: row.id, name: row.name, note: "", path: `models/${row.id}`, late: false }),
  },
];

/** Everything in the workspace that is waiting for someone, for as far as this person may see. Lists with nothing in them are left out. */
export async function needsAttention(member: Member): Promise<WaitingGroup[]> {
  const today = todayIn(member.org.timezone);
  const mine = rules.filter((rule) => can(member.role, rule.needs));
  // Every statement gets the same four values. `given` names them all, because the database refuses values a statement doesn’t mention.
  const answers = await env.DB.batch<Row>(mine.map(({ sql, until = 0 }) => env.DB.prepare(`WITH given AS (SELECT ?1, ?2, ?3, ?4) ${sql} LIMIT ${EACH + 1}`).bind(member.org.id, today, addDays(today, until), feesOk(member))));
  return mine.map(({ key, title, why, read }, i) => ({ key, title, why, items: answers[i].results.slice(0, EACH).map((row) => read(row, today)), more: answers[i].results.length > EACH })).filter((group) => group.items.length);
}
