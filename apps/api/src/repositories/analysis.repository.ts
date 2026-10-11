
import { prisma } from "../config/prisma.js";
import type { AnalysisOutput } from "../schemas/analysis.schema.js";

export const analysisRepository = {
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
        rawResult: JSON.parse(JSON.stringify(result)),
        requirements: {
          create: result.requirements.map((item) => ({
            description: item.description,
            type: item.type,
            priority: item.priority
          }))
        }
      },
      include: {
        requirements: true
      }
    });
  }
};
