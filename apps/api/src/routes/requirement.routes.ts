import { Router } from "express";
import { requirementController } from "../controllers/requirement.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";

export const requirementRouter = Router();

requirementRouter.use(requireAuth);

requirementRouter.patch("/:id", requirementController.update);
requirementRouter.delete("/:id", requirementController.remove);
