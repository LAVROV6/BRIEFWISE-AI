import type { AnalysisResult, RequirementUpdate } from "@/types";
import RequirementList from "@/components/RequirementList";

export default function AnalysisResults({
  analysis,
  onUpdateRequirement,
  onDeleteRequirement
}: {
  analysis: AnalysisResult;
  onUpdateRequirement?: (id: string, update: RequirementUpdate) => Promise<void>;
  onDeleteRequirement?: (id: string) => Promise<void>;
}) {
  const result = analysis.rawResult;
  const accepted = analysis.requirements.filter((r) => r.status === "ACCEPTED").length;

  const lists: Array<[string, string[]]> = [
    ["Ambiguities", result.ambiguities],
    ["Assumptions", result.assumptions]
  ];

  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-xl font-semibold">Summary</h2>
        <p className="mt-2 leading-7">{result.summary}</p>
      </section>

      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-semibold">Extracted requirements</h2>
          {analysis.requirements.length > 0 && (
            <span className="text-sm text-gray-500">
              {accepted} of {analysis.requirements.length} accepted
            </span>
          )}
        </div>
        <div className="mt-3">
          <RequirementList
            requirements={analysis.requirements}
            onUpdate={onUpdateRequirement}
            onDelete={onDeleteRequirement}
          />
        </div>
      </section>

      {lists.map(([heading, items]) => (
        <section key={heading}>
          <h2 className="text-xl font-semibold">{heading}</h2>

          {items.length === 0 ? (
            <p className="mt-3 text-sm text-gray-600">None.</p>
          ) : (
            <ul className="mt-3 list-disc space-y-2 pl-6">
              {items.map((item, index) => (
                <li key={`${heading}-${index}`}>{item}</li>
              ))}
            </ul>
          )}
        </section>
      ))}

      <section>
        <h2 className="text-xl font-semibold">Risks</h2>
        {result.risks.length === 0 ? (
          <p className="mt-3 text-sm text-gray-600">None.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {result.risks.map((risk, index) => (
              <li
                key={`${risk.description}-${index}`}
                className="rounded-lg border p-4"
              >
                <span className="text-xs font-semibold">
                  {risk.severity}
                </span>
                <p className="mt-2">{risk.description}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
