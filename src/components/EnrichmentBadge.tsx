import { cn } from "@/lib/utils";
import type { EnrichmentStatus } from "@/lib/types";

const CONFIG: Record<EnrichmentStatus, { label: string; className: string }> = {
  enriched: { label: "Enriched", className: "badge-green" },
  partial: { label: "Partial", className: "badge-yellow" },
  pending: { label: "Pending", className: "badge-gray" },
  not_found: { label: "Not Found", className: "badge-orange" },
  error: { label: "Error", className: "badge-red" },
};

export default function EnrichmentBadge({ status }: { status: EnrichmentStatus }) {
  const { label, className } = CONFIG[status] || CONFIG.pending;
  return <span className={cn("badge", className)}>{label}</span>;
}
