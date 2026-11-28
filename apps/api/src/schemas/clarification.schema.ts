import { z } from "zod";

export const MAX_CLARIFICATIONS_PER_BRIEF = 50;

export const createClarificationSchema = z.object({
  question: z.string().trim().min(1).max(1000),
  answer: z.string().trim().min(1).max(2000)
});

export type CreateClarificationInput = z.infer<typeof createClarificationSchema>;
