import { notFound } from "next/navigation";
import { Refuse } from "@/lib/server/http";

/** For pages: a record that doesn't exist, or belongs to another workspace, shows the "not here" page. */
export async function orMissing<T>(found: Promise<T>): Promise<T> {
  try {
    return await found;
  } catch (error) {
    if (error instanceof Refuse && error.status === 404) notFound();
    throw error;
  }
}
