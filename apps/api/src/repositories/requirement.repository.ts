import { prisma } from "../config/prisma.js";
import type { UpdateRequirementInput } from "../schemas/requirement.schema.js";

// Every query filters through analysis -> brief -> userId, so a user can only
// touch requirements on their own briefs.
function ownedBy(id: string, userId: string) {
  return { id, analysis: { brief: { userId } } };
}

export const requirementRepository = {
  async update(id: string, userId: string, data: UpdateRequirementInput) {
    const result = await prisma.requirement.updateMany({
      where: ownedBy(id, userId),
      data
    });

    if (result.count === 0) return null;

    return prisma.requirement.findUnique({ where: { id } });
  },

  delete(id: string, userId: string) {
    return prisma.requirement.deleteMany({ where: ownedBy(id, userId) });
  }
};
