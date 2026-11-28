import type { AnalysisResult, BriefWithAnalyses, Requirement } from "@/types";

export const BRIEF_ID = "brief-1";

export const baseBrief: BriefWithAnalyses = {
  id: BRIEF_ID,
  title: "Campus Book Swap",
  content: "A marketplace where students exchange used textbooks.",
  status: "PENDING",
  createdAt: "2026-11-01T10:00:00.000Z",
  updatedAt: "2026-11-01T10:00:00.000Z",
  analyses: [],
  clarifications: []
};

export function makeRequirement(overrides: Partial<Requirement> = {}): Requirement {
  return {
    id: "req-1",
    description: "Students can list a textbook.",
    type: "FUNCTIONAL",
    priority: "HIGH",
    status: "PROPOSED",
    ...overrides
  };
}

export function makeAnalysis(
  summary: string,
  overrides: Partial<AnalysisResult> = {}
): AnalysisResult {
  return {
    id: `analysis-${summary.replace(/\W+/g, "-")}`,
    summary,
    model: "gemini-test",
    createdAt: "2026-11-02T10:00:00.000Z",
    rawResult: {
      summary,
      requirements: [
        { description: "Students can list a textbook.", type: "FUNCTIONAL", priority: "HIGH" }
      ],
      ambiguities: ["Does money change hands?"],
      assumptions: ["Users have a university email."],
      risks: [{ description: "Low listing volume at launch.", severity: "MEDIUM" }],
      questions: ["Should the platform handle payments?"]
    },
    requirements: [makeRequirement()],
    ...overrides
  };
}
