import type { Request, Response, NextFunction } from "express";
import { createClarificationSchema } from "../schemas/clarification.schema.js";
import { clarificationService } from "../services/clarification.service.js";
import { AppError } from "../middleware/error.middleware.js";

export const clarificationController = {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createClarificationSchema.safeParse(req.body);

      if (!parsed.success) {
        throw new AppError(400, "VALIDATION_ERROR", "Invalid answer input");
      }

      const clarification = await clarificationService.create(
        req.userId!,
        req.params.id as string,
        parsed.data
      );

      res.status(201).json({ data: clarification });
    } catch (error) {
      next(error);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      await clarificationService.remove(
        req.userId!,
        req.params.id as string,
        req.params.clarificationId as string
      );

      res.status(204).end();
    } catch (error) {
      next(error);
    }
  }
};
