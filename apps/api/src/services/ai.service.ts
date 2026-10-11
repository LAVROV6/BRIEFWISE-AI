import { GoogleGenAI } from "@google/genai";

import { env } from "../config/env.js";
import {
  analysisOutputSchema,
  type AnalysisOutput,
} from "../schemas/analysis.schema.js";
import { AppError } from "../middleware/error.middleware.js";

const client = new GoogleGenAI({
  apiKey: env.GEMINI_API_KEY,
});

const systemPrompt = `
You are Briefwise AI, a software requirements analyst.

Analyze software project briefs and return structured, actionable
requirements that help developers understand what they need to build.

Identify:
- A concise summary of the project.
- Functional requirements describing system behavior.
- Non-functional requirements covering security, performance,
  reliability, usability, and scalability.
- Ambiguities and missing information.
- Assumptions that need confirmation.
- Potential risks and dependencies.
- Recommended next steps.

Rules:
- Base your analysis on the supplied brief.
- Do not present assumptions as confirmed requirements.
- Identify unclear or missing information explicitly.
- Make recommendations specific and actionable.
- Return valid JSON matching the required output structure.
- Do not include Markdown code fences or text outside the JSON.
`;

export async function analyzeBrief(
  title: string,
  content: string,
): Promise<AnalysisOutput> {
  if (!env.GEMINI_API_KEY || !env.GEMINI_MODEL) {
    throw new AppError(
      503,
      "AI_NOT_CONFIGURED",
      "AI analysis is not configured",
    );
  }

  let responseText: string;

  try {
    const response = await client.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: JSON.stringify({
        task: "Analyze this software project brief.",
        title,
        brief: content,
        requiredOutput: {
          summary: "A concise project summary",
          functionalRequirements: [],
          nonFunctionalRequirements: [],
          ambiguities: [],
          assumptions: [],
          risks: [],
          nextSteps: [],
        },
      }),
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.2,
        responseMimeType: "application/json",
      },
    });

    responseText = response.text ?? "";

    if (!responseText.trim()) {
      throw new AppError(
        502,
        "AI_EMPTY_RESPONSE",
        "Gemini returned an empty response",
      );
    }
  } catch (error: unknown) {
    if (error instanceof AppError) {
      throw error;
    }

    console.error("Gemini API request failed:", error);

    throw new AppError(
      502,
      "AI_PROVIDER_ERROR",
      "The AI provider could not analyze the brief",
    );
  }

  let parsedResponse: unknown;

  try {
    parsedResponse = JSON.parse(responseText);
  } catch {
    throw new AppError(
      502,
      "AI_INVALID_JSON",
      "Gemini returned invalid JSON",
    );
  }

  const validationResult =
    analysisOutputSchema.safeParse(parsedResponse);

  if (!validationResult.success) {
    console.error(
      "Gemini output validation failed:",
      validationResult.error.flatten(),
    );

    throw new AppError(
      502,
      "AI_INVALID_OUTPUT",
      "The AI response does not match the required analysis format",
    );
  }

  return validationResult.data;
}
