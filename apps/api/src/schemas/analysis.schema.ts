
import { z } from "zod";

export const analysisOutputSchema = z.object({
  summary: z.string().min(1).max(5000),

  requirements: z.array(
    z.object({
      description: z.string().min(1).max(2000),
      type: z.enum([
        "FUNCTIONAL",
        "NON_FUNCTIONAL"
      ]),
      priority: z.enum([
        "LOW",
        "MEDIUM",
        "HIGH",
        "CRITICAL"
      ])
    })
  ).max(100),

  ambiguities: z.array(z.string().max(1000)).max(50),

  assumptions: z.array(z.string().max(1000)).max(50),

  risks: z.array(
    z.object({
      description: z.string().min(1).max(1000),
      severity: z.enum(["LOW", "MEDIUM", "HIGH"])
    })
  ).max(50),

  questions: z.array(z.string().max(1000)).max(50)
});

export type AnalysisOutput = z.infer<
  typeof analysisOutputSchema
>;
