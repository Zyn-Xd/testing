import { limit } from "../../server/auth";
import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { checkPassword } from "../secrets";
import type { User } from "../types";

/** Asks for the password again before something serious. Tries are counted for each account, not only each address.
    A wrong one is 403, because the screens treat 401 as being signed out. Answers with the saved password's hash. */
export async function confirmPassword(request: Request, user: User, given: unknown) {
  await limit(request, `password-${user.id}`, { mine: 10, everyone: 20, window: 900_000 });
  const saved = (await env.DB.prepare("SELECT password FROM users WHERE id = ?").bind(user.id).first<{ password: string }>())?.password;
  if (!(await checkPassword(typeof given === "string" ? given.slice(0, 200) : "", saved)) || !saved) throw new Refuse(403, "That password isn’t right.");
  return saved;
}

export function newPassword(value: unknown) {
  if (typeof value !== "string" || value.length < 12 || value.length > 200) throw new Refuse(400, "Use a password of 12 to 200 characters.");
  return value;
}
