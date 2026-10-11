
export type RequirementType =
  | "FUNCTIONAL"
  | "NON_FUNCTIONAL";

export type Priority =
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "CRITICAL";

export interface Brief {
  id: string;
  title: string;
  content: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface Requirement {
  id: string;
  description: string;
  type: RequirementType;
  priority: Priority;
}

export interface AnalysisResult {
  id: string;
  summary: string;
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
