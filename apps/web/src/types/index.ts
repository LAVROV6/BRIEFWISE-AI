
export type RequirementType =
  | "FUNCTIONAL"
  | "NON_FUNCTIONAL";

export type Priority =
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "CRITICAL";

export type RequirementStatus = "PROPOSED" | "ACCEPTED" | "REJECTED";

export type BriefStatus = "PENDING" | "ANALYSING" | "COMPLETED" | "FAILED";

export interface User {
  id: string;
  email: string;
}

export interface Brief {
  id: string;
  title: string;
  content: string;
  status: BriefStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Clarification {
  id: string;
  question: string;
  answer: string;
  createdAt: string;
}

// GET /briefs/:id includes the latest analysis (at most one item) and the
// stakeholder answers that feed the next analysis.
export interface BriefWithAnalyses extends Brief {
  analyses: AnalysisResult[];
  clarifications: Clarification[];
}

export interface Requirement {
  id: string;
  description: string;
  type: RequirementType;
  priority: Priority;
  status: RequirementStatus;
}

export type RequirementUpdate = Partial<
  Pick<Requirement, "description" | "type" | "priority" | "status">
>;

export interface AnalysisResult {
  id: string;
  summary: string;
  model?: string;
  rawResult: {
    summary: string;
    requirements: Array<{
      description: string;
      type: RequirementType;
      priority: Priority;
    }>;
    ambiguities: string[];
    assumptions: string[];
    risks: Array<{
      description: string;
      severity: "LOW" | "MEDIUM" | "HIGH";
    }>;
    questions: string[];
  };
  requirements: Requirement[];
  createdAt: string;
}

// GET /briefs/:id/analyses
export interface AnalysisSummary {
  id: string;
  createdAt: string;
  model: string;
  summary: string;
  _count: { requirements: number };
}
