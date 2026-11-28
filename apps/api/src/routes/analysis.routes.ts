import { Router } from "express";
import { analysisController } from "../controllers/analysis.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { aiRateLimiter } from "../middleware/rate-limit.middleware.js";

export const analysisRouter = Router();

analysisRouter.use(requireAuth);

analysisRouter.post(
  "/briefs/:id",
  aiRateLimiter,
  analysisController.create
);

analysisRouter.get("/:id", analysisController.get);
