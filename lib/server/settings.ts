import { env } from "./env";

export const saveSettings = (values: Record<string, unknown>) =>
  env.DB.batch(Object.entries(values).map(([key, value]) => env.DB.prepare("INSERT OR REPLACE INTO settings (k, v) VALUES (?, ?)").bind(key, JSON.stringify(value))));
