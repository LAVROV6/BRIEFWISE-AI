import { briefRepository } from "../repositories/brief.repository.js";
import { clarificationRepository } from "../repositories/clarification.repository.js";
import { AppError } from "../middleware/error.middleware.js";
import {
  MAX_CLARIFICATIONS_PER_BRIEF,
  type CreateClarificationInput
} from "../schemas/clarification.schema.js";

export const clarificationService = {
  async create(userId: string, briefId: string, input: CreateClarificationInput) {
    const brief = await briefRepository.findOwned(briefId, userId);

    if (!brief) {
      throw new AppError(404, "BRIEF_NOT_FOUND", "Brief not found");
    }

    const count = await clarificationRepository.countForBrief(briefId);

    if (count >= MAX_CLARIFICATIONS_PER_BRIEF) {
      throw new AppError(
        409,
        "CLARIFICATION_LIMIT_REACHED",
        `A brief can have at most ${MAX_CLARIFICATIONS_PER_BRIEF} answered questions.`
      );
    }

    return clarificationRepository.create(briefId, input);
  },

  async remove(userId: string, briefId: string, clarificationId: string) {
    const result = await clarificationRepository.delete(
      clarificationId,
      briefId,
      userId
    );

    if (result.count === 0) {
      throw new AppError(404, "CLARIFICATION_NOT_FOUND", "Answer not found");
    }
  }
};
