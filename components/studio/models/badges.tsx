import type { ModelStatus } from "@/lib/platform/types";
import { Badge } from "../ui";

const statuses = { active: ["good", "Active"], paused: ["warn", "Paused"], archived: ["plain", "Archived"] } as const;

export function ModelBadges({ status, minor }: { status: ModelStatus; minor: boolean }) {
  const [tone, name] = statuses[status];
  return <span className="flex flex-wrap gap-2"><Badge tone={tone}>{name}</Badge>{minor && <Badge tone="bad">Under 18</Badge>}</span>;
}
export const photoSrc = (handle: string, modelId: string, photoId: string, size: "big" | "small" = "small") => `/api/studio/${handle}/models/${modelId}/photos/${photoId}?size=${size}`;
