import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { analysisService } from "../services/analysis.service.js";
import { AppError } from "../middleware/error.middleware.js";

const paramsSchema = z.object({
  id: z.string().min(1)
});

function parseId(req: Request, message: string) {
  const params = paramsSchema.safeParse(req.params);

  if (!params.success) {
    throw new AppError(400, "VALIDATION_ERROR", message);
  }

  return params.data.id;
}

export const analysisController = {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const analysis = await analysisService.analyze(
        req.userId!,
        parseId(req, "Invalid brief ID")
      );

      res.status(201).json({ data: analysis });
    } catch (error) {
      next(error);
    }
  },

  async listForBrief(req: Request, res: Response, next: NextFunction) {
    try {
      const analyses = await analysisService.listForBrief(
        req.userId!,
        parseId(req, "Invalid brief ID")
      );

      res.json({ data: analyses });
    } catch (error) {
      next(error);
    }
  },

  async get(req: Request, res: Response, next: NextFunction) {
    try {
      const analysis = await analysisService.get(
        req.userId!,
        parseId(req, "Invalid analysis ID")
      );

      res.json({ data: analysis });
    } catch (error) {
      next(error);
    }
  }
};
