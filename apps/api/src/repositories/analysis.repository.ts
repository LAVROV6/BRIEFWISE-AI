
import { prisma } from "../config/prisma.js";
import type { AnalysisOutput } from "../schemas/analysis.schema.js";
import { requirementOrder } from "./brief.repository.js";

export const analysisRepository = {
  // Returns a PrismaPromise (not awaited) so callers can run it in a transaction.
  create(
    briefId: string,
    model: string,
    result: AnalysisOutput
  ) {
    return prisma.analysis.create({
      data: {
        briefId,
        model,
        summary: result.summary,
        rawResult: result,
        requirements: {
          create: result.requirements.map((item) => ({
            description: item.description,
            type: item.type,
            priority: item.priority
          }))
        }
      },
      include: {
        requirements: { orderBy: requirementOrder }
      }
    });
  },

  listForBrief(briefId: string, userId: string) {
    return prisma.analysis.findMany({
      where: { briefId, brief: { userId } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        createdAt: true,
        model: true,
        summary: true,
        _count: { select: { requirements: true } }
      }
    });
  },

  findByIdForUser(id: string, userId: string) {
    return prisma.analysis.findFirst({
      where: { id, brief: { userId } },
      include: { requirements: { orderBy: requirementOrder } }
    });
  }
};
