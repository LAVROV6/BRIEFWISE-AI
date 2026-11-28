import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import {
  app,
  createBrief,
  prisma,
  resetDatabase,
  signedInAgent,
  validAnalysis,
  validBrief
} from "./helpers.js";

// Replace the Gemini SDK so tests never call the real API.
const { generateContent } = vi.hoisted(() => ({ generateContent: vi.fn() }));

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  }
}));

function geminiReturns(text: string | undefined) {
  generateContent.mockResolvedValueOnce({ text });
}

beforeEach(async () => {
  await resetDatabase();
  generateContent.mockReset();
});

// The AI rate limiter allows 10 requests per hour, and its count is kept
// per test file. Keep this file under 10 analysis requests in total; the
// AI failure cases live in analysis-errors.test.ts.
describe("POST /api/analyses/briefs/:id", () => {
  it("requires authentication", async () => {
    await request(app).post("/api/analyses/briefs/anything").expect(401);
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("analyses the brief, stores the result and returns it", async () => {
    const { agent } = await signedInAgent();
    const brief = await createBrief(agent);
    geminiReturns(JSON.stringify(validAnalysis));

    const response = await agent
      .post(`/api/analyses/briefs/${brief.id}`)
      .expect(201);

    // The brief is sent to Gemini with the configured model and JSON mode.
    expect(generateContent).toHaveBeenCalledTimes(1);
    const call = generateContent.mock.calls[0][0];
    expect(call.model).toBe("test-gemini-model");
    expect(call.config.responseMimeType).toBe("application/json");
    expect(JSON.parse(call.contents)).toMatchObject({
      title: validBrief.title,
      brief: validBrief.content
    });

    const analysis = response.body.data;
    expect(analysis).toMatchObject({
      briefId: brief.id,
      model: "test-gemini-model",
      summary: validAnalysis.summary,
      rawResult: validAnalysis
    });
    expect(
      analysis.requirements.map(({ description, type, priority }: Record<string, string>) => ({
        description,
        type,
        priority
      }))
    ).toEqual(expect.arrayContaining(validAnalysis.requirements));
    expect(analysis.requirements).toHaveLength(2);

    expect(await prisma.requirement.count({ where: { analysisId: analysis.id } })).toBe(2);
  });

  it("makes the latest analysis available on the brief detail endpoint", async () => {
    const { agent } = await signedInAgent();
    const brief = await createBrief(agent);

    geminiReturns(JSON.stringify(validAnalysis));
    await agent.post(`/api/analyses/briefs/${brief.id}`).expect(201);

    geminiReturns(JSON.stringify({ ...validAnalysis, summary: "Updated summary" }));
    const rerun = await agent.post(`/api/analyses/briefs/${brief.id}`).expect(201);

    const detail = await agent.get(`/api/briefs/${brief.id}`).expect(200);

    expect(detail.body.data.analyses).toHaveLength(1);
    expect(detail.body.data.analyses[0]).toMatchObject({
      id: rerun.body.data.id,
      summary: "Updated summary"
    });
    expect(detail.body.data.analyses[0].requirements).toHaveLength(2);
    expect(await prisma.analysis.count({ where: { briefId: brief.id } })).toBe(2);
  });

  it("does not analyse another user's brief", async () => {
    const { agent: owner } = await signedInAgent("owner@example.com");
    const { agent: intruder } = await signedInAgent("intruder@example.com");
    const brief = await createBrief(owner);

    const response = await intruder
      .post(`/api/analyses/briefs/${brief.id}`)
      .expect(404);

    expect(response.body.error.code).toBe("BRIEF_NOT_FOUND");
    expect(generateContent).not.toHaveBeenCalled();
    expect(await prisma.analysis.count()).toBe(0);
  });

  it("returns 404 for a brief that does not exist", async () => {
    const { agent } = await signedInAgent();

    await agent.post("/api/analyses/briefs/does-not-exist").expect(404);
    expect(generateContent).not.toHaveBeenCalled();
  });
});
