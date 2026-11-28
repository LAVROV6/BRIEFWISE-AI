import { z } from "zod";

export const requirementTypes = ["FUNCTIONAL", "NON_FUNCTIONAL"] as const;
export const requirementPriorities = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export const requirementStatuses = ["PROPOSED", "ACCEPTED", "REJECTED"] as const;

export const updateRequirementSchema = z
  .object({
    description: z.string().trim().min(1).max(2000).optional(),
    type: z.enum(requirementTypes).optional(),
    priority: z.enum(requirementPriorities).optional(),
    status: z.enum(requirementStatuses).optional()
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update"
  });

export type UpdateRequirementInput = z.infer<typeof updateRequirementSchema>;
