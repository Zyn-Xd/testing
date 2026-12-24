/*
 * Everything a report can be made of. Reports choose from these lists by name; the SQL here is the only SQL they run.
 * In all of it: ?1 is the workspace, ?2 and ?3 the first and last day or '', ?4 the status, ?5 the client, ?6 the model, ?7 the branch and ?8 the label, each '' for any.
 */
export type Kind = "text" | "day" | "number" | "money";
export type Column = { name: string; sql: string; kind: Kind; /** Words for values that are kept as codes. */ names?: Record<string, string>; /** Shown when nobody has chosen columns. */ first?: true };
type GroupBy = { name: string; key: string; label: string; join?: string; /** A column that means something else for one of the group, such as one model's fee. */ instead?: Record<string, string> };
export type Filter = "client" | "model" | "branch" | "label";
export type Subject = {
  name: string; one: string; many: string;
  /** All of it is about amounts, so it's only for people who see money. */
  money?: true;
  from: string; where: string;
  /** The days a period can go by. The first is used unless another is chosen. */
  days: Record<string, { name: string; sql: string }>;
  /** Can be listed without choosing a period. */
  anytime?: true;
  status: { name: string; any: string; options: Record<string, string>; sql: string };
  filters: Partial<Record<Filter, { name: string; sql: string }>>;
  columns: Record<string, Column>;
  groups: Record<string, GroupBy>;
};

const branch = (column: string) => ({ name: "Branch", sql: `(?7 = '' OR (?7 = 'none' AND ${column} IS NULL) OR ${column} = ?7)` });
const client = (column: string) => ({ name: "Client", sql: `(?5 = '' OR ${column} = ?5)` });
/** Whether this model is one the report is about. */
const wanted = (at: string) => `(?6 = '' OR ${at}.model_id = ?6) AND (?8 = '' OR EXISTS (SELECT 1 FROM model_labels l WHERE l.model_id = ${at}.model_id AND l.org_id = ${at}.org_id AND l.label = ?8))`;
const added = (table: string) => `date(${table}.created_at / 1000, 'unixepoch')`;
const names = (sql: string) => `(SELECT group_concat(name, ', ') FROM (${sql} ORDER BY 1))`;
const worked = "j.status IN ('confirmed', 'done')";
const noClient = "coalesce(c.name, 'No client')";
const jobStatuses = { enquiry: "Enquiry", option: "Option", confirmed: "Confirmed", done: "Done", cancelled: "Cancelled" };
const clientTypes = { brand: "Brand", magazine: "Magazine", photographer: "Photographer", production: "Production company", casting: "Casting director", other: "Other" };
const signed = (column: string) => `(CASE d.kind WHEN 'credit' THEN -d.${column} ELSE d.${column} END)`;

export const subjects = {
  bookings: {
    name: "Bookings", one: "booking", many: "bookings",
    from: "jobs j LEFT JOIN clients c ON c.id = j.client_id AND c.org_id = j.org_id LEFT JOIN branches b ON b.id = j.branch_id AND b.org_id = j.org_id LEFT JOIN booking_details d ON d.job_id = j.id AND d.org_id = j.org_id",
    where: `j.org_id = ?1 AND ((?6 = '' AND ?8 = '') OR EXISTS (SELECT 1 FROM job_models w WHERE w.job_id = j.id AND w.org_id = j.org_id AND ${wanted("w")}))`,
    days: { starts: { name: "First day", sql: "j.starts_on" }, added: { name: "Day it was added", sql: added("j") } },
    status: { name: "Status", any: "Any except cancelled", options: jobStatuses, sql: "((?4 = '' AND j.status <> 'cancelled') OR j.status = ?4)" },
    filters: { client: client("j.client_id"), model: { name: "Model", sql: "1" }, branch: branch("j.branch_id"), label: { name: "Models’ tag or skill", sql: "1" } },
    columns: {
      title: { name: "Booking", sql: "j.title", kind: "text", first: true },
      status: { name: "Status", sql: "j.status", kind: "text", names: jobStatuses, first: true },
      starts: { name: "First day", sql: "j.starts_on", kind: "day", first: true },
      ends: { name: "Last day", sql: "coalesce(j.ends_on, j.starts_on)", kind: "day" },
      client: { name: "Client", sql: "c.name", kind: "text", first: true },
      models: { name: "Models", sql: names("SELECT m.name FROM job_models w JOIN models m ON m.id = w.model_id WHERE w.job_id = j.id AND w.org_id = j.org_id"), kind: "text" },
      branch: { name: "Branch", sql: "b.name", kind: "text" },
      location: { name: "Location", sql: "d.location", kind: "text" },
      added: { name: "Added", sql: added("j"), kind: "day" },
      days: { name: "Days", sql: "(CAST(julianday(coalesce(j.ends_on, j.starts_on)) - julianday(j.starts_on) AS INTEGER) + 1)", kind: "number" },
      people: { name: "Number of models", sql: `(SELECT count(*) FROM job_models w WHERE w.job_id = j.id AND w.org_id = j.org_id AND ${wanted("w")})`, kind: "number" },
      fees: { name: "Fees", sql: `coalesce((SELECT sum(w.fee) FROM job_models w WHERE w.job_id = j.id AND w.org_id = j.org_id AND ${wanted("w")}), 0)`, kind: "money", first: true },
    },
    groups: {
      client: { name: "Client", key: "c.id", label: noClient },
      model: { name: "Model", key: "g.id", label: "g.name", join: `JOIN job_models w ON w.job_id = j.id AND w.org_id = j.org_id AND ${wanted("w")} JOIN models g ON g.id = w.model_id AND g.org_id = j.org_id`, instead: { fees: "w.fee", people: "1" } },
      status: { name: "Status", key: "j.status", label: "j.status" },
      branch: { name: "Branch", key: "b.id", label: "coalesce(b.name, 'No branch')" },
    },
  },
  models: {
    name: "Models", one: "model", many: "models", anytime: true,
    from: "models m LEFT JOIN branches b ON b.id = m.branch_id AND b.org_id = m.org_id LEFT JOIN model_details d ON d.model_id = m.id AND d.org_id = m.org_id",
    where: "m.org_id = ?1",
    days: { added: { name: "Day they were added", sql: added("m") } },
    status: { name: "Status", any: "Any except archived", options: { active: "Active", paused: "Paused", archived: "Archived" }, sql: "((?4 = '' AND m.status <> 'archived') OR m.status = ?4)" },
    filters: { branch: branch("m.branch_id"), label: { name: "Tag or skill", sql: "(?8 = '' OR EXISTS (SELECT 1 FROM model_labels l WHERE l.model_id = m.id AND l.org_id = m.org_id AND l.label = ?8))" } },
    columns: {
      name: { name: "Model", sql: "m.name", kind: "text", first: true },
      status: { name: "Status", sql: "m.status", kind: "text", names: { active: "Active", paused: "Paused", archived: "Archived" }, first: true },
      branch: { name: "Branch", sql: "b.name", kind: "text" },
      city: { name: "City", sql: "d.city", kind: "text", first: true },
      labels: { name: "Tags and skills", sql: names("SELECT l.label AS name FROM model_labels l WHERE l.model_id = m.id AND l.org_id = m.org_id"), kind: "text" },
      added: { name: "Added", sql: added("m"), kind: "day", first: true },
      last: { name: "Latest booking", sql: `(SELECT max(j.starts_on) FROM job_models w JOIN jobs j ON j.id = w.job_id AND j.org_id = w.org_id WHERE w.model_id = m.id AND w.org_id = m.org_id AND ${worked})`, kind: "day" },
      bookings: { name: "Bookings in all", sql: `(SELECT count(*) FROM job_models w JOIN jobs j ON j.id = w.job_id AND j.org_id = w.org_id WHERE w.model_id = m.id AND w.org_id = m.org_id AND ${worked})`, kind: "number", first: true },
      fees: { name: "Fees in all", sql: `coalesce((SELECT sum(w.fee) FROM job_models w JOIN jobs j ON j.id = w.job_id AND j.org_id = w.org_id WHERE w.model_id = m.id AND w.org_id = m.org_id AND ${worked}), 0)`, kind: "money" },
    },
    groups: { status: { name: "Status", key: "m.status", label: "m.status" }, branch: { name: "Branch", key: "b.id", label: "coalesce(b.name, 'No branch')" } },
  },
  clients: {
    name: "Clients", one: "client", many: "clients", anytime: true,
    from: "clients c LEFT JOIN client_details d ON d.client_id = c.id AND d.org_id = c.org_id",
    where: "c.org_id = ?1 AND NOT EXISTS (SELECT 1 FROM client_merges x WHERE x.from_id = c.id)",
    days: { added: { name: "Day they were added", sql: added("c") } },
    status: { name: "Status", any: "Any except archived", options: { active: "Active", archived: "Archived" }, sql: "((?4 = '' AND c.status <> 'archived') OR c.status = ?4)" },
    filters: { label: { name: "Tag", sql: "(?8 = '' OR EXISTS (SELECT 1 FROM client_tags t WHERE t.client_id = c.id AND t.org_id = c.org_id AND t.tag = ?8))" } },
    columns: {
      name: { name: "Client", sql: "c.name", kind: "text", first: true },
      status: { name: "Status", sql: "c.status", kind: "text", names: { active: "Active", archived: "Archived" } },
      type: { name: "Type", sql: "coalesce(d.type, 'other')", kind: "text", names: clientTypes, first: true },
      labels: { name: "Tags", sql: names("SELECT t.tag AS name FROM client_tags t WHERE t.client_id = c.id AND t.org_id = c.org_id"), kind: "text" },
      source: { name: "Where they came from", sql: "d.source", kind: "text" },
      added: { name: "Added", sql: added("c"), kind: "day", first: true },
      last: { name: "Latest booking", sql: `(SELECT max(j.starts_on) FROM jobs j WHERE j.client_id = c.id AND j.org_id = c.org_id AND ${worked})`, kind: "day", first: true },
      bookings: { name: "Bookings in all", sql: `(SELECT count(*) FROM jobs j WHERE j.client_id = c.id AND j.org_id = c.org_id AND ${worked})`, kind: "number", first: true },
      fees: { name: "Fees in all", sql: `coalesce((SELECT sum(w.fee) FROM jobs j JOIN job_models w ON w.job_id = j.id AND w.org_id = j.org_id WHERE j.client_id = c.id AND j.org_id = c.org_id AND ${worked}), 0)`, kind: "money" },
    },
    groups: { status: { name: "Status", key: "c.status", label: "c.status" }, type: { name: "Type", key: "coalesce(d.type, 'other')", label: "coalesce(d.type, 'other')" } },
  },
  invoices: {
    name: "Invoices and credit notes", one: "invoice or credit note", many: "invoices and credit notes", money: true,
    from: "money_documents d LEFT JOIN client_merges x ON x.from_id = d.client_id AND x.org_id = d.org_id LEFT JOIN clients c ON c.id = coalesce(x.into_id, d.client_id) AND c.org_id = d.org_id LEFT JOIN jobs j ON j.id = d.job_id AND j.org_id = d.org_id LEFT JOIN branches b ON b.id = j.branch_id AND b.org_id = d.org_id",
    where: "d.org_id = ?1 AND d.kind IN ('invoice', 'credit') AND d.state <> 'draft'",
    days: { issued: { name: "Day it was issued", sql: "d.issued_on" }, due: { name: "Day it is due", sql: "d.due_on" } },
    status: { name: "Status", any: "Any except void", options: { issued: "Issued", void: "Void" }, sql: "((?4 = '' AND d.state <> 'void') OR d.state = ?4)" },
    filters: { client: client("c.id"), branch: branch("j.branch_id") },
    columns: {
      number: { name: "Number", sql: "(CASE d.kind WHEN 'credit' THEN 'CN-' ELSE 'INV-' END || printf('%04d', d.number))", kind: "text", first: true },
      status: { name: "Status", sql: "d.state", kind: "text", names: { issued: "Issued", void: "Void" } },
      client: { name: "Billed to", sql: "coalesce(c.name, d.bill_name)", kind: "text", first: true },
      reference: { name: "Reference", sql: "d.reference", kind: "text" },
      branch: { name: "Branch", sql: "b.name", kind: "text" },
      issued: { name: "Issued", sql: "d.issued_on", kind: "day", first: true },
      due: { name: "Due", sql: "d.due_on", kind: "day" },
      net: { name: "Before tax", sql: signed("net"), kind: "money", first: true },
      tax: { name: "Tax", sql: signed("tax"), kind: "money" },
      total: { name: "Total", sql: signed("total"), kind: "money", first: true },
      owed: { name: "Still owed", sql: "(CASE WHEN d.kind = 'invoice' AND d.state = 'issued' THEN (SELECT i.balance FROM money_invoices i WHERE i.id = d.id) ELSE 0 END)", kind: "money", first: true },
    },
    groups: { client: { name: "Client", key: "coalesce(c.id, d.bill_name)", label: "coalesce(c.name, d.bill_name)" }, status: { name: "Status", key: "d.state", label: "d.state" }, branch: { name: "Branch", key: "b.id", label: "coalesce(b.name, 'No branch')" } },
  },
  expenses: {
    name: "Expenses", one: "expense", many: "expenses", money: true,
    from: "money_expenses e LEFT JOIN clients c ON c.id = e.client_id AND c.org_id = e.org_id LEFT JOIN jobs j ON j.id = e.job_id AND j.org_id = e.org_id LEFT JOIN branches b ON b.id = j.branch_id AND b.org_id = e.org_id",
    where: "e.org_id = ?1",
    days: { spent: { name: "Day it was spent", sql: "e.spent_on" } },
    // The same words the expense form offers. A test checks that they stay the same.
    status: { name: "Category", any: "Any category", options: Object.fromEntries(["Travel", "Accommodation", "Studio hire", "Hair and make-up", "Styling", "Equipment", "Test shoot", "Marketing", "Office", "Other"].map((name) => [name, name])), sql: "(?4 = '' OR e.category = ?4)" },
    filters: { client: client("e.client_id"), branch: branch("j.branch_id") },
    columns: {
      spent: { name: "Date", sql: "e.spent_on", kind: "day", first: true },
      category: { name: "Category", sql: "e.category", kind: "text", first: true },
      what: { name: "What for", sql: "e.description", kind: "text", first: true },
      supplier: { name: "Paid to", sql: "e.supplier", kind: "text" },
      client: { name: "Client", sql: "c.name", kind: "text" },
      booking: { name: "Booking", sql: "j.title", kind: "text" },
      branch: { name: "Branch", sql: "b.name", kind: "text" },
      amount: { name: "Amount", sql: "e.amount", kind: "money", first: true },
    },
    groups: { status: { name: "Category", key: "e.category", label: "e.category" }, client: { name: "Client", key: "c.id", label: noClient }, branch: { name: "Branch", key: "b.id", label: "coalesce(b.name, 'No branch')" } },
  },
  castings: {
    name: "Castings", one: "casting", many: "castings",
    from: "castings k LEFT JOIN clients c ON c.id = k.client_id AND c.org_id = k.org_id",
    where: `k.org_id = ?1 AND ((?6 = '' AND ?8 = '') OR EXISTS (SELECT 1 FROM casting_people w WHERE w.casting_id = k.id AND w.org_id = k.org_id AND ${wanted("w")}))`,
    days: { added: { name: "Day it was added", sql: added("k") }, deadline: { name: "Deadline", sql: "k.deadline" }, shoot: { name: "First shoot day", sql: "k.shoot_from" } },
    status: { name: "Status", any: "Any status", options: { draft: "Draft", open: "Open", closed: "Closed" }, sql: "(?4 = '' OR k.status = ?4)" },
    filters: { client: client("k.client_id"), model: { name: "Model", sql: "1" }, label: { name: "Models’ tag or skill", sql: "1" } },
    columns: {
      title: { name: "Casting", sql: "k.title", kind: "text", first: true },
      status: { name: "Status", sql: "k.status", kind: "text", names: { draft: "Draft", open: "Open", closed: "Closed" }, first: true },
      client: { name: "Client", sql: "c.name", kind: "text", first: true },
      added: { name: "Added", sql: added("k"), kind: "day", first: true },
      deadline: { name: "Deadline", sql: "k.deadline", kind: "day" },
      shoot: { name: "First shoot day", sql: "k.shoot_from", kind: "day" },
      forward: { name: "Put forward", sql: `(SELECT count(*) FROM casting_people w WHERE w.casting_id = k.id AND w.org_id = k.org_id AND ${wanted("w")})`, kind: "number", first: true },
      chosen: { name: "Chosen", sql: `(SELECT count(*) FROM casting_people w WHERE w.casting_id = k.id AND w.org_id = k.org_id AND w.stage = 'chosen' AND ${wanted("w")})`, kind: "number", first: true },
    },
    groups: {
      client: { name: "Client", key: "c.id", label: noClient },
      // Someone put forward for two roles is still in one casting.
      model: { name: "Model", key: "g.id", label: "g.name", join: `JOIN (SELECT w.casting_id, w.model_id, count(*) AS forward, sum(w.stage = 'chosen') AS chosen FROM casting_people w WHERE w.org_id = ?1 AND ${wanted("w")} GROUP BY w.casting_id, w.model_id) w ON w.casting_id = k.id JOIN models g ON g.id = w.model_id AND g.org_id = k.org_id`, instead: { forward: "w.forward", chosen: "w.chosen" } },
      status: { name: "Status", key: "k.status", label: "k.status" },
    },
  },
} satisfies Record<string, Subject>;

export type SubjectKey = keyof typeof subjects;
export const subjectKeys = Object.keys(subjects) as SubjectKey[];
export const subjectOf = (key: SubjectKey): Subject => subjects[key];

export const hows = { count: "How many", sum: "Added up", average: "Average" } as const;
export type How = keyof typeof hows;
export const periods = { month: "This month", "last-month": "Last month", quarter: "This quarter", "last-quarter": "Last quarter", year: "This year", "last-year": "Last year", "12-months": "The last 12 months", dates: "Between two dates" } as const;
export type Period = keyof typeof periods | "any";
export const times = { month: "Month", quarter: "Quarter", year: "Year" } as const;
