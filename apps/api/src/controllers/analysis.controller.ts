import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { analysisService } from "../services/analysis.service.js";
import { AppError } from "../middleware/error.middleware.js";

const paramsSchema = z.object({
  id: z.string().min(1)
});

export const analysisController = {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const params = paramsSchema.safeParse(req.params);

      if (!params.success) {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "Invalid brief ID"
        );
      }

      const analysis = await analysisService.analyze(
        req.userId!,
        params.data.id
      );

      res.status(201).json({ data: analysis });
    } catch (error) {
      next(error);
    }
  }
};