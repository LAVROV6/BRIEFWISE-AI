import { requirementRepository } from "../repositories/requirement.repository.js";
import { AppError } from "../middleware/error.middleware.js";
import type { UpdateRequirementInput } from "../schemas/requirement.schema.js";

function notFound() {
  return new AppError(404, "REQUIREMENT_NOT_FOUND", "Requirement not found");
}

export const requirementService = {
  async update(userId: string, id: string, input: UpdateRequirementInput) {
    const requirement = await requirementRepository.update(id, userId, input);

    if (!requirement) throw notFound();

    return requirement;
  },

  async remove(userId: string, id: string) {
    const result = await requirementRepository.delete(id, userId);

    if (result.count === 0) throw notFound();
  }
};
