import { notFound } from "next/navigation";
import { getProfile } from "@/lib/platform/models/profile";
import type { Permission } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { Refuse } from "@/lib/server/http";

/** The start of every page about one model. */
export async function loadModel(params: Promise<{ org: string; id: string }>, permission: Permission = "read") {
  const { org, id } = await params;
  const member = await pageMember(org, permission);
  const model = await getProfile(member, id).catch((error: unknown) => {
    if (error instanceof Refuse && error.status === 404) return notFound();
    throw error;
  });
  return { member, model };
}
