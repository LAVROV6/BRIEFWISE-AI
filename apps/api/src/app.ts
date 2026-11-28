
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";

import { briefRouter } from "./routes/brief.routes.js";
import { analysisRouter } from "./routes/analysis.routes.js";
import { authRouter } from "./routes/auth.routes.js";
import { requirementRouter } from "./routes/requirement.routes.js";
import { errorMiddleware } from "./middleware/error.middleware.js";


export const app = express();

app.use(helmet());

app.use(
  cors({
    origin: process.env.WEB_ORIGIN ?? "http://localhost:3001",
    credentials: true
  })
);

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRouter);
app.use("/api/briefs", briefRouter);
app.use("/api/analyses", analysisRouter);
app.use("/api/requirements", requirementRouter);

app.use((_req, res) => {
  res.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: "Route not found"
    }
  });
});

app.use(errorMiddleware);
