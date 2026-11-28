import type { Requirement } from "@/types";

export default function RequirementList({
  requirements
}: {
  requirements: Requirement[];
}) {
  if (requirements.length === 0) {
    return <p>No requirements were extracted.</p>;
  }

  return (
    <ul className="space-y-3">
      {requirements.map((requirement) => (
        <li
          key={requirement.id}
          className="rounded-lg border p-4"
        >
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded bg-gray-100 px-2 py-1">
              {requirement.type.replace("_", " ")}
            </span>
            <span className="rounded bg-gray-100 px-2 py-1">
              {requirement.priority}
            </span>
          </div>

          <p className="mt-2">{requirement.description}</p>
        </li>
      ))}
    </ul>
  );
}