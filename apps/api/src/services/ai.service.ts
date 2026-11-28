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

Your JSON output must match this exact structure:
{
  "summary": "A concise summary of the project",
  "requirements": [
    {
      "description": "Requirement text",
      "type": "FUNCTIONAL" | "NON_FUNCTIONAL",
      "priority": "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"
    }
  ],
  "ambiguities": ["string"],
  "assumptions": ["string"],
  "risks": [
    {
      "description": "Risk description",
      "severity": "LOW" | "MEDIUM" | "HIGH"
    }
  ],
  "questions": ["string"]
}

Rules:
- Base your analysis on the supplied brief.
- Do not present assumptions as confirmed requirements.
- Identify unclear or missing information explicitly.
- Make recommendations specific and actionable.
- Return only valid JSON, no Markdown fences and no text outside the JSON.
- Use the exact keys and value types shown above.
- If a section has no items, use an empty array.
- "clarifications" contains questions that stakeholders have already
  answered. Treat those answers as confirmed facts, update the
  requirements accordingly, and do not ask those questions again.
`;

export interface ClarificationInput {
  question: string;
  answer: string;
}

export async function analyzeBrief(
  title: string,
  content: string,
  clarifications: ClarificationInput[] = [],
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
        clarifications,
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

    // 402 = prepaid credits depleted, 429 = quota or rate limit exceeded.
    // Both are problems with the AI account, not with the user's brief.
    const providerStatus = (error as { status?: unknown } | null)?.status;

    if (providerStatus === 402 || providerStatus === 429) {
      throw new AppError(
        503,
        "AI_QUOTA_EXCEEDED",
        "AI analysis is temporarily unavailable because the AI provider's quota has been used up. Please try again later.",
      );
    }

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
