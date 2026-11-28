import { beforeEach, describe, expect, it, vi } from "vitest";
import { createBrief, resetDatabase, signedInAgent, validAnalysis } from "./helpers.js";

// Each test file gets a fresh copy of the in-memory limiter, so this file
// starts with a count of zero.
const { generateContent } = vi.hoisted(() => ({ generateContent: vi.fn() }));

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  }
}));

beforeEach(resetDatabase);

describe("AI rate limiting", () => {
  it("allows 10 analysis requests per hour and rejects the 11th", async () => {
    const { agent } = await signedInAgent();
    const brief = await createBrief(agent);
    generateContent.mockResolvedValue({ text: JSON.stringify(validAnalysis) });

    for (let i = 0; i < 10; i++) {
      await agent.post(`/api/analyses/briefs/${brief.id}`).expect(201);
    }

    const response = await agent
      .post(`/api/analyses/briefs/${brief.id}`)
      .expect(429);

    expect(response.body.error.code).toBe("RATE_LIMITED");
  });
});
