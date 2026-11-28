import Link from "next/link";
import type { Brief } from "@/types";
import StatusBadge from "@/components/StatusBadge";

export default function BriefCard({
  brief
}: {
  brief: Brief;
}) {
  return (
    <Link
      href={`/briefs/${brief.id}`}
      className="block rounded-xl border p-5 transition hover:shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-semibold">{brief.title}</h2>
        <StatusBadge status={brief.status} />
      </div>

      <p className="mt-2 line-clamp-3 text-sm text-gray-600">
        {brief.content}
      </p>

      <p className="mt-4 text-xs text-gray-500">
        Updated {new Date(brief.updatedAt).toLocaleDateString()}
      </p>
    </Link>
  );
}
