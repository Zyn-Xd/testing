import { env } from "../../server/env";
import { type Input, text, whole } from "../input";
import { logged } from "../orgs";
import type { Member, Org } from "../types";
import type { Seller, Settings } from "./types";

const start: Settings = { business_name: "", address: "", tax_number: "", payment_details: "", tax_rate: 0, due_days: 30, terms: "", commission: 0 };

export const getSettings = async (orgId: string): Promise<Settings> =>
  (await env.DB.prepare("SELECT business_name, address, tax_number, payment_details, tax_rate, due_days, terms, commission FROM money_settings WHERE org_id = ?").bind(orgId).first<Settings>()) ?? start;

export async function saveSettings(member: Member, input: Input) {
  const values = [
    text(input.business_name, "The business name", 120, false),
    text(input.address, "The address", 500, false),
    text(input.tax_number, "The tax number", 60, false),
    text(input.payment_details, "The bank details", 500, false),
    whole(input.tax_rate, "The tax rate (in hundredths of a percent)", 0, 10_000),
    whole(input.due_days, "The days to pay", 0, 365),
    text(input.terms, "The terms", 2000, false),
    whole(input.commission, "The commission (in hundredths of a percent)", 0, 10_000),
  ];
  await env.DB.batch([
    env.DB.prepare("INSERT OR REPLACE INTO money_settings (org_id, business_name, address, tax_number, payment_details, tax_rate, due_days, terms, commission, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(member.org.id, ...values, Date.now()),
    logged(member, "changed the money settings", ""),
  ]);
}

export const sellerFrom = (org: Pick<Org, "name">, settings: Settings): Seller => ({ name: settings.business_name || org.name, address: settings.address, tax_number: settings.tax_number, payment_details: settings.payment_details });

/** Today where the workspace is. */
export const todayFor = (org: Org) => new Intl.DateTimeFormat("en-CA", { timeZone: org.timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
