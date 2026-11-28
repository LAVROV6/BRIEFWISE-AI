import request from "supertest";
import { app } from "../src/app.js";
import { prisma } from "../src/config/prisma.js";
import { assertIsTestDatabase } from "./test-database.js";
import type { AnalysisOutput } from "../src/schemas/analysis.schema.js";
import { analysisRepository } from "../src/repositories/analysis.repository.js";

export { app, prisma };

export const AUTH_COOKIE = "briefwise_token";

export const validBrief = {
  title: "Campus Book Swap",
  content:
    "A marketplace where university students can list, find and exchange used textbooks on campus."
};

export const validAnalysis: AnalysisOutput = {
  summary: "A campus marketplace for swapping used textbooks.",
  requirements: [
    {
      description: "Students can list a textbook with title, edition and condition.",
      type: "FUNCTIONAL",
      priority: "HIGH"
    },
    {
      description: "Search results load in under one second.",
      type: "NON_FUNCTIONAL",
      priority: "MEDIUM"
    }
  ],
  ambiguities: ["It is unclear whether money changes hands."],
  assumptions: ["Users sign in with a university email address."],
  risks: [
    { description: "Low listing volume at launch.", severity: "MEDIUM" }
  ],
  questions: ["Should the platform handle payments?"]
};

export async function resetDatabase() {
  assertIsTestDatabase(process.env.DATABASE_URL ?? "");

  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "Requirement", "Analysis", "Clarification", "Brief", "User" CASCADE'
  );
}

/** Registers a user and returns a supertest agent that keeps the auth cookie. */
export async function signedInAgent(
  email = "student@example.com",
  password = "correct-horse-battery"
) {
  const agent = request.agent(app);

  const response = await agent
    .post("/api/auth/register")
    .send({ email, password })
    .expect(201);

  return { agent, user: response.body.user as { id: string; email: string } };
}

export async function createBrief(
  agent: ReturnType<typeof request.agent>,
  brief = validBrief
) {
  const response = await agent.post("/api/briefs").send(brief).expect(201);
  return response.body.data as { id: string; title: string; content: string };
}

export function getCookie(response: request.Response, name: string) {
  const header = response.headers["set-cookie"] as unknown as string[] | undefined;
  return header?.find((cookie) => cookie.startsWith(`${name}=`));
}

/** Stores an analysis directly, without calling the API or the rate limiter. */
export function seedAnalysis(briefId: string, result: AnalysisOutput = validAnalysis) {
  return analysisRepository.create(briefId, "seeded-model", result);
}
