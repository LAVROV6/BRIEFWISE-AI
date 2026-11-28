
import { z } from "zod";

export const createBriefSchema = z.object({
  title: z.string().trim().min(3).max(120),
  content: z.string().trim().min(30).max(20000)
});

export const briefIdSchema = z.object({
  id: z.string().min(1)
});

export type CreateBriefInput = z.infer<
  typeof createBriefSchema
>;
