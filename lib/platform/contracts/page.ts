import { notFound } from "next/navigation";
import { Refuse } from "../../server/http";

/** For pages: something that doesn't exist, or that this person may not see, shows the "not found" page. */
export async function found<T>(loading: Promise<T>): Promise<T> {
  try {
    return await loading;
  } catch (error) {
    if (error instanceof Refuse && error.status === 404) notFound();
    throw error;
  }
}
