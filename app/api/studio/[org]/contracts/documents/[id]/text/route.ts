import { getDocument } from "@/lib/platform/contracts/documents";
import { requireMember } from "@/lib/platform/session";
import { Refuse, route } from "@/lib/server/http";

/** The exact text that was sent, as a file. Its SHA-256 is the contract's fingerprint, so anyone can check it. */
export const GET = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const { frozen } = await getDocument(await requireMember(request, org, "read"), id);
  if (frozen === null) throw new Refuse(409, "This contract hasn’t been sent yet.");
  return new Response(frozen, { headers: { "content-type": "text/plain; charset=utf-8", "content-disposition": 'attachment; filename="contract.txt"', "cache-control": "no-store", "x-content-type-options": "nosniff" } });
});
