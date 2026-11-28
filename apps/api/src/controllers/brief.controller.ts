
import type { Request, Response, NextFunction } from "express";
import { createBriefSchema } from "../schemas/brief.schema.js";
import { briefService } from "../services/brief.service.js";
import { AppError } from "../middleware/error.middleware.js";

export const briefController = {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createBriefSchema.safeParse(req.body);

      if (!parsed.success) {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "Invalid brief input"
        );
      }

      const userId = req.userId!;

      const brief = await briefService.create(
        userId,
        parsed.data.title,
        parsed.data.content
      );

      res.status(201).json({ data: brief });
    } catch (error) {
      next(error);
    }
  },

  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const briefs = await briefService.list(req.userId!);
      res.json({ data: briefs });
    } catch (error) {
      next(error);
    }
  },

  async get(req: Request, res: Response, next: NextFunction) {
    try {
      const brief = await briefService.get(
        req.userId!,
        req.params.id as string
      );

      res.json({ data: brief });
    } catch (error) {
      next(error);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      await briefService.remove(
        req.userId!,
        req.params.id as string
      );

      res.status(204).end();
    } catch (error) {
      next(error);
    }
  }
};
