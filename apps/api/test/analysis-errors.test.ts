import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createBrief,
  prisma,
  resetDatabase,
  signedInAgent,
  validAnalysis
} from "./helpers.js";

const { generateContent } = vi.hoisted(() => ({ generateContent: vi.fn() }));

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  }
}));

beforeEach(async () => {
  await resetDatabase();
  generateContent.mockReset();
  // The service logs provider and validation failures; keep test output clean.
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("analysis failures from the AI provider", () => {
  it.each([
    ["an empty response", { text: "" }, "AI_EMPTY_RESPONSE"],
    ["text that is not JSON", { text: "Here is your analysis: ..." }, "AI_INVALID_JSON"],
    [
      "JSON that does not match the schema",
      { text: JSON.stringify({ ...validAnalysis, requirements: [{ description: "x", type: "OTHER", priority: "HIGH" }] }) },
      "AI_INVALID_OUTPUT"
    ],
    [
      "JSON missing required sections",
      { text: JSON.stringify({ summary: "Only a summary" }) },
      "AI_INVALID_OUTPUT"
    ]
  ])("returns 502 for %s and stores nothing", async (_label, geminiResponse, code) => {
    const { agent } = await signedInAgent();
    const brief = await createBrief(agent);
    generateContent.mockResolvedValueOnce(geminiResponse);

    const response = await agent
      .post(`/api/analyses/briefs/${brief.id}`)
      .expect(502);

    expect(response.body.error.code).toBe(code);
    expect(await prisma.analysis.count()).toBe(0);
  });

  it("returns 502 without leaking provider details when the SDK throws", async () => {
    const { agent } = await signedInAgent();
    const brief = await createBrief(agent);
    generateContent.mockRejectedValueOnce(new Error("API key sk-secret is invalid"));

    const response = await agent
      .post(`/api/analyses/briefs/${brief.id}`)
      .expect(502);

    expect(response.body.error).toEqual({
      code: "AI_PROVIDER_ERROR",
      message: "The AI provider could not analyze the brief"
    });
    expect(JSON.stringify(response.body)).not.toContain("sk-secret");
  });

  it.each([
    [402, "prepayment credits are depleted"],
    [429, "quota exceeded"]
  ])("returns 503 AI_QUOTA_EXCEEDED when the provider responds %i", async (status, providerMessage) => {
    const { agent } = await signedInAgent();
    const brief = await createBrief(agent);
    generateContent.mockRejectedValueOnce(
      Object.assign(new Error(providerMessage), { status })
    );

    const response = await agent
      .post(`/api/analyses/briefs/${brief.id}`)
      .expect(503);

    expect(response.body.error.code).toBe("AI_QUOTA_EXCEEDED");
    expect(response.body.error.message).not.toContain(providerMessage);
    expect(await prisma.analysis.count()).toBe(0);
  });
});
