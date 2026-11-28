import { prisma } from "../config/prisma.js";
import type { CreateClarificationInput } from "../schemas/clarification.schema.js";

export const clarificationRepository = {
  countForBrief(briefId: string) {
    return prisma.clarification.count({ where: { briefId } });
  },

  create(briefId: string, input: CreateClarificationInput) {
    return prisma.clarification.create({
      data: { briefId, question: input.question, answer: input.answer }
    });
  },

  delete(id: string, briefId: string, userId: string) {
    return prisma.clarification.deleteMany({
      where: { id, briefId, brief: { userId } }
    });
  }
};
