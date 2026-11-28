import type { Request, Response, NextFunction } from "express";
import { updateRequirementSchema } from "../schemas/requirement.schema.js";
import { requirementService } from "../services/requirement.service.js";
import { AppError } from "../middleware/error.middleware.js";

export const requirementController = {
  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = updateRequirementSchema.safeParse(req.body);

      if (!parsed.success) {
        throw new AppError(400, "VALIDATION_ERROR", "Invalid requirement input");
      }

      const requirement = await requirementService.update(
        req.userId!,
        req.params.id as string,
        parsed.data
      );

      res.json({ data: requirement });
    } catch (error) {
      next(error);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      await requirementService.remove(req.userId!, req.params.id as string);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  }
};
