
import { briefRepository } from "../repositories/brief.repository.js";
import { AppError } from "../middleware/error.middleware.js";

export const briefService = {
  create(userId: string, title: string, content: string) {
    return briefRepository.create(userId, title, content);
  },

  list(userId: string) {
    return briefRepository.findAllByUser(userId);
  },

  async get(userId: string, id: string) {
    const brief = await briefRepository.findByIdForUser(
      id,
      userId
    );

    if (!brief) {
      throw new AppError(404, "BRIEF_NOT_FOUND", "Brief not found");
    }

    return brief;
  },

  async remove(userId: string, id: string) {
    const result = await briefRepository.delete(id, userId);

    if (result.count === 0) {
      throw new AppError(404, "BRIEF_NOT_FOUND", "Brief not found");
    }
  }
};
