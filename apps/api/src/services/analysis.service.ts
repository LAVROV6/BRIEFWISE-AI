
import { prisma } from "../config/prisma.js";
import { analyzeBrief } from "./ai.service.js";
import { analysisRepository } from "../repositories/analysis.repository.js";
import { briefRepository } from "../repositories/brief.repository.js";
import { AppError } from "../middleware/error.middleware.js";
import { env } from "../config/env.js";

// An analysis stuck in ANALYSING for longer than this (e.g. after a crash)
// may be started again.
export const STALE_ANALYSIS_MS = 2 * 60 * 1000;

function briefNotFound() {
  return new AppError(404, "BRIEF_NOT_FOUND", "Brief not found");
}

export const analysisService = {
  async analyze(userId: string, briefId: string) {
    const claimed = await briefRepository.claimForAnalysis(
      briefId,
      userId,
      new Date(Date.now() - STALE_ANALYSIS_MS)
    );

    if (!claimed) {
      const exists = await briefRepository.findOwned(briefId, userId);

      if (!exists) throw briefNotFound();

      throw new AppError(
        409,
        "ANALYSIS_IN_PROGRESS",
        "This brief is already being analysed. Please wait for it to finish."
      );
    }

    try {
      const brief = await briefRepository.findOwned(briefId, userId);

      if (!brief) throw briefNotFound();

      const result = await analyzeBrief(
        brief.title,
        brief.content,
        brief.clarifications.map(({ question, answer }) => ({ question, answer }))
      );

      // Store the analysis and mark the brief complete together.
      const [analysis] = await prisma.$transaction([
        analysisRepository.create(
          brief.id,
          env.GEMINI_MODEL ?? "unknown",
          result
        ),
        briefRepository.setStatus(brief.id, "COMPLETED")
      ]);

      return analysis;
    } catch (error) {
      await briefRepository
        .setStatus(briefId, "FAILED")
        .catch(() => undefined); // The brief may have been deleted meanwhile.

      throw error;
    }
  },

  async listForBrief(userId: string, briefId: string) {
    const brief = await briefRepository.findOwned(briefId, userId);

    if (!brief) throw briefNotFound();

    return analysisRepository.listForBrief(briefId, userId);
  },

  async get(userId: string, analysisId: string) {
    const analysis = await analysisRepository.findByIdForUser(analysisId, userId);

    if (!analysis) {
      throw new AppError(404, "ANALYSIS_NOT_FOUND", "Analysis not found");
    }

    return analysis;
  }
};
