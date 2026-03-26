import { cn } from "@/lib/utils";
import type { LeadSourceType } from "@/lib/types";

export default function SourceBadge({ type }: { type: LeadSourceType }) {
  return (
    <span
      className={cn(
        "badge",
        type === "webinar" ? "badge-purple" : "badge-blue"
      )}
    >
      {type === "webinar" ? "Webinar" : "Event"}
    </span>
  );
}
