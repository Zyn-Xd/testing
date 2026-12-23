export type Role = "owner" | "manager" | "booker" | "viewer";
export type OrgKind = "solo" | "agency";
export type User = { id: string; email: string; name: string };
export type Org = { id: string; handle: string; name: string; kind: OrgKind; currency: string; timezone: string };
/** Someone signed in, looking at one workspace they belong to. */
export type Member = { user: User; org: Org; role: Role };

export type ModelStatus = "active" | "paused" | "archived";
export type ModelRow = { id: string; org_id: string; name: string; email: string; status: ModelStatus; branch_id: string | null; created_at: number; updated_at: number };
export type ClientStatus = "active" | "archived";
export type ClientRow = { id: string; org_id: string; name: string; email: string; status: ClientStatus; created_at: number; updated_at: number };
export type JobStatus = "enquiry" | "option" | "confirmed" | "done" | "cancelled";
/** Days are YYYY-MM-DD. Money everywhere is a whole number of pence or cents. */
export type JobRow = { id: string; org_id: string; client_id: string | null; title: string; status: JobStatus; starts_on: string | null; ends_on: string | null; branch_id: string | null; created_at: number; updated_at: number };
