import { env, type Statement } from "../../server/env";
import { Refuse } from "../../server/http";

/** Put this straight after a change that has conditions. If the change touched nothing, the whole batch is undone. */
export const mustHaveChanged = () => env.DB.prepare("INSERT INTO team_guard (ok) SELECT 0 WHERE changes() = 0");

/** Saves everything or nothing. `message` is shown when a condition stopped being true at the last moment. */
export async function save(statements: Statement[], message = "Something changed while you were looking. Check the page and try again.") {
  try {
    await env.DB.batch(statements);
  } catch (error) {
    if (String(error).includes("team_nothing_changed")) throw new Refuse(409, message);
    throw error;
  }
}
