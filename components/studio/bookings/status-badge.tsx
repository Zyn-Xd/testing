import { statusNames } from "@/lib/platform/bookings/status";
import type { JobStatus } from "@/lib/platform/types";
import { Badge } from "../ui";

const tones = { enquiry: "plain", option: "warn", confirmed: "good", done: "plain", cancelled: "bad" } as const;
export const StatusBadge = ({ status, expired }: { status: JobStatus; expired?: boolean }) => <Badge tone={expired ? "bad" : tones[status]}>{expired ? "Option ended" : statusNames[status]}</Badge>;
