export type Kind = "quote" | "invoice" | "credit";
export type State = "draft" | "issued" | "accepted" | "declined" | "void";
export const kindNames: Record<Kind, string> = { quote: "Quote", invoice: "Invoice", credit: "Credit note" };

export type Settings = { business_name: string; address: string; tax_number: string; payment_details: string; tax_rate: number; due_days: number; terms: string; commission: number };
/** Who a document is from. Copied onto it when it's issued, so later changes to the settings don't rewrite old invoices. */
export type Seller = { name: string; address: string; tax_number: string; payment_details: string };

export type DocumentRow = {
  id: string; kind: Kind; state: State; number: number | null; currency: string;
  client_id: string | null; job_id: string | null; from_job_id: string | null; from_quote_id: string | null; credits_id: string | null;
  bill_name: string; bill_details: string; reference: string; seller: string;
  issued_on: string | null; due_on: string | null; notes: string; terms: string;
  net: number; tax: number; total: number;
  answered_by: string; answered_at: number | null; void_reason: string; version: number; updated_at: number;
  // Only invoices have these.
  paid?: number; credited?: number; balance?: number;
};
export type LineRow = { id: string; description: string; quantity: number; unit_price: number; tax_rate: number; net: number; tax: number; model_id: string | null; commission: number; expense_id: string | null; discount: number; full_price: number | null };
/** A line of a draft. Its sums are always worked out again on the server. `unit_price` has the discount taken off, and `full_price` is what it was, or null without one. */
export type DraftLine = Omit<LineRow, "id" | "net" | "tax" | "discount" | "full_price"> & Partial<Pick<LineRow, "discount" | "full_price">>;
export type PaymentRow = { id: string; kind: "payment" | "refund"; amount: number; paid_on: string; method: string; note: string };
export type LinkRow = { id: string; expires_at: number; cancelled_at: number | null; created_at: number };
export type ExpenseRow = { id: string; spent_on: string; category: string; supplier: string; description: string; amount: number; rebill: number; client_id: string | null; job_id: string | null; client_name: string | null; document_id: string | null; document_number: number | null };

export const paymentMethods = ["Bank transfer", "Card", "Cash", "Cheque", "Other"] as const;
export const expenseCategories = ["Travel", "Accommodation", "Studio hire", "Hair and make-up", "Styling", "Equipment", "Test shoot", "Marketing", "Office", "Other"] as const;
