
import { prisma } from "../config/prisma.js";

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
            requirements: true
          }
        }
      }
    });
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
