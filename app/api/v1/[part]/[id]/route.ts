import { answer, readOne, readOnly } from "@/lib/platform/api/answer";

export const GET = answer(async (visit, _request, { params }: { params: Promise<{ part: string; id: string }> }) => { const { part, id } = await params; return readOne(visit, part, id); });
export { readOnly as DELETE, readOnly as PATCH, readOnly as POST, readOnly as PUT };
