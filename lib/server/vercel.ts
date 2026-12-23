import { type Client, createClient, type InArgs, type InStatement, type ResultSet } from "@libsql/client/web";
import type { Database, Statement } from "./env";

/**
 * Stands in for `cloudflare:workers` when the site is built for Vercel (see vite.config.ts).
 * Turso runs the same SQL as Cloudflare D1, so only the way of calling it differs.
 */
let client: Client | undefined;
function connect() {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) throw new Error("TURSO_DATABASE_URL isn't set. Connect a Turso database to the project on Vercel.");
  return (client ??= createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN, intMode: "number" }));
}

const plain = <T>({ columns, rows }: ResultSet) => rows.map((row) => Object.fromEntries(columns.map((name, i) => [name, row[i]])) as T);

class Query implements Statement {
  constructor(readonly sql: string, readonly args: unknown[] = []) {}
  bind(...values: unknown[]) {
    return new Query(this.sql, values);
  }
  get statement(): InStatement {
    return { sql: this.sql, args: this.args as InArgs };
  }
  async all<T>() {
    return { results: plain<T>(await connect().execute(this.statement)) };
  }
  async first<T>() {
    return (await this.all<T>()).results[0] ?? null;
  }
  run() {
    return this.all();
  }
}

const DB: Database = {
  prepare: (sql) => new Query(sql),
  // All or nothing, like D1's batch.
  batch: async <T>(statements: Statement[]) => (await connect().batch((statements as Query[]).map((query) => query.statement), "write")).map((result) => ({ results: plain<T>(result) })),
};

export const env = {
  DB,
  get ADMIN_PASSWORD() {
    return process.env.ADMIN_PASSWORD;
  },
  // Vercel sets this itself, so a visitor can't fake it.
  ADDRESS_HEADER: "x-real-ip",
};
