
import { prisma } from "../config/prisma.js";
import { analyzeBrief } from "./ai.service.js";
import { analysisRepository } from "../repositories/analysis.repository.js";
import { AppError } from "../middleware/error.middleware.js";
import { env } from "../config/env.js";

export const analysisService = {
  async analyze(userId: string, briefId: string) {
    const brief = await prisma.brief.findFirst({
      where: {
        id: briefId,
        userId
      }
    });

    if (!brief) {
      throw new AppError(
        404,
        "BRIEF_NOT_FOUND",
        "Brief not found"
      );
    }

    const result = await analyzeBrief(
      brief.title,
      brief.content
    );

    const analysis = await analysisRepository.create(
      brief.id,
      env.GEMINI_MODEL ?? "gemini-1.5-flash",
      result
    );

    return analysis;
  }
};
