import { answer, readList, readOnly } from "@/lib/platform/api/answer";

export const GET = answer(async (visit, request, { params }: { params: Promise<{ part: string }> }) => readList(visit, (await params).part, new URL(request.url).searchParams));
export { readOnly as DELETE, readOnly as PATCH, readOnly as POST, readOnly as PUT };
