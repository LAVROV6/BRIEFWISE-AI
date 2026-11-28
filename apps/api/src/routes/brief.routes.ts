import { Router } from "express";
import { briefController } from "../controllers/brief.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";

export const briefRouter = Router();

briefRouter.use(requireAuth);

briefRouter.post("/", briefController.create);
briefRouter.get("/", briefController.list);
briefRouter.get("/:id", briefController.get);
briefRouter.delete("/:id", briefController.remove);