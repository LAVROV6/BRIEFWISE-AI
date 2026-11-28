import { Router } from "express";
import { briefController } from "../controllers/brief.controller.js";
import { analysisController } from "../controllers/analysis.controller.js";
import { clarificationController } from "../controllers/clarification.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";

export const briefRouter = Router();

briefRouter.use(requireAuth);

briefRouter.post("/", briefController.create);
briefRouter.get("/", briefController.list);
briefRouter.get("/:id", briefController.get);
briefRouter.delete("/:id", briefController.remove);

briefRouter.get("/:id/analyses", analysisController.listForBrief);

briefRouter.post("/:id/clarifications", clarificationController.create);
briefRouter.delete(
  "/:id/clarifications/:clarificationId",
  clarificationController.remove
);
