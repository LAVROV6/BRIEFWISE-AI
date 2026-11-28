
import { prisma } from "../config/prisma.js";

export type BriefStatus = "PENDING" | "ANALYSING" | "COMPLETED" | "FAILED";

export const requirementOrder = [
  { createdAt: "asc" as const },
  { id: "asc" as const }
];

export const briefRepository = {
  create(userId: string, title: string, content: string) {
    return prisma.brief.create({
      data: {
        userId,
        title,
        content
      }
    });
  },

  findAllByUser(userId: string) {
    return prisma.brief.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" }
    });
  },

  findOwned(id: string, userId: string) {
    return prisma.brief.findFirst({
      where: { id, userId },
      include: { clarifications: { orderBy: { createdAt: "asc" } } }
    });
  },

  findByIdForUser(id: string, userId: string) {
    return prisma.brief.findFirst({
      where: {
        id,
        userId
      },
      include: {
        analyses: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: {
            requirements: { orderBy: requirementOrder }
          }
        },
        clarifications: { orderBy: { createdAt: "asc" } }
      }
    });
  },

  /**
   * Atomically marks the brief as ANALYSING. Returns false if it is already
   * being analysed, unless that analysis started before `staleBefore`
   * (e.g. the server crashed mid-request).
   */
  async claimForAnalysis(id: string, userId: string, staleBefore: Date) {
    const result = await prisma.brief.updateMany({
      where: {
        id,
        userId,
        OR: [
          { status: { not: "ANALYSING" } },
          { updatedAt: { lt: staleBefore } }
        ]
      },
      data: { status: "ANALYSING" }
    });

    return result.count === 1;
  },

  setStatus(id: string, status: BriefStatus) {
    return prisma.brief.update({ where: { id }, data: { status } });
  },

  delete(id: string, userId: string) {
    return prisma.brief.deleteMany({
      where: {
        id,
        userId
      }
    });
  }
};
