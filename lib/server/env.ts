import { env as workerEnv } from "cloudflare:workers";

type Row = Record<string, unknown>;
export interface Statement {
  bind(...values: unknown[]): Statement;
  first<T = Row>(): Promise<T | null>;
  all<T = Row>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}
export interface Database {
  prepare(sql: string): Statement;
  batch<T = Row>(statements: Statement[]): Promise<{ results: T[] }[]>;
}
export const env = workerEnv as unknown as { DB: Database; ADMIN_PASSWORD?: string; ADDRESS_HEADER?: string };
