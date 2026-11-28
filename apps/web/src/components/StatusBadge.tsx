import type { BriefStatus } from "@/types";

const styles: Record<BriefStatus, { label: string; className: string }> = {
  PENDING: { label: "Not analysed", className: "bg-gray-100 text-gray-700" },
  ANALYSING: { label: "Analysing…", className: "bg-amber-100 text-amber-800" },
  COMPLETED: { label: "Analysed", className: "bg-green-100 text-green-800" },
  FAILED: { label: "Analysis failed", className: "bg-red-100 text-red-800" }
};

export default function StatusBadge({ status }: { status: BriefStatus }) {
  const style = styles[status] ?? styles.PENDING;

  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${style.className}`}>
      {style.label}
    </span>
  );
}
