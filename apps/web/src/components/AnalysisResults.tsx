import type { AnalysisResult } from "@/types";
import RequirementList from "@/components/RequirementList";

export default function AnalysisResults({
  analysis
}: {
  analysis: AnalysisResult;
}) {
  const result = analysis.rawResult;

  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-xl font-semibold">Summary</h2>
        <p className="mt-2 leading-7">{result.summary}</p>
      </section>

      <section>
        <h2 className="text-xl font-semibold">
          Extracted requirements
        </h2>
        <div className="mt-3">
          <RequirementList
            requirements={analysis.requirements}
          />
        </div>
      </section>

      {[
        ["Ambiguities", result.ambiguities],
        ["Assumptions", result.assumptions],
        ["Questions for stakeholders", result.questions]
      ].map(([heading, items]) => (
        <section key={heading as string}>
          <h2 className="text-xl font-semibold">
            {heading as string}
          </h2>

          <ul className="mt-3 list-disc space-y-2 pl-6">
            {(items as string[]).map((item, index) => (
              <li key={`${heading}-${index}`}>{item}</li>
            ))}
          </ul>
        </section>
      ))}

      <section>
        <h2 className="text-xl font-semibold">Risks</h2>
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
      </section>
    </div>
  );
}