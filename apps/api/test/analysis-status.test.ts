import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createBrief,
  prisma,
  resetDatabase,
  seedAnalysis,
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
  vi.spyOn(console, "error").mockImplementation(() => {});
});

async function briefStatus(id: string) {
  return (await prisma.brief.findUniqueOrThrow({ where: { id } })).status;
}

// Keep this file under 10 analysis POSTs (the per-file rate limit).
describe("brief status during analysis", () => {
  it("moves PENDING -> ANALYSING -> COMPLETED", async () => {
    const { agent } = await signedInAgent();
    const brief = await createBrief(agent);
    expect(await briefStatus(brief.id)).toBe("PENDING");

    let statusDuringCall: string | undefined;
    generateContent.mockImplementationOnce(async () => {
      statusDuringCall = await briefStatus(brief.id);
      return { text: JSON.stringify(validAnalysis) };
    });

    await agent.post(`/api/analyses/briefs/${brief.id}`).expect(201);

    expect(statusDuringCall).toBe("ANALYSING");
    expect(await briefStatus(brief.id)).toBe("COMPLETED");
  });

  it("marks the brief FAILED when the AI call fails", async () => {
    const { agent } = await signedInAgent();
    const brief = await createBrief(agent);
    generateContent.mockResolvedValueOnce({ text: "not json" });

    await agent.post(`/api/analyses/briefs/${brief.id}`).expect(502);

    expect(await briefStatus(brief.id)).toBe("FAILED");
  });

  it("rejects a second analysis while one is in progress", async () => {
    const { agent } = await signedInAgent();
    const brief = await createBrief(agent);
    await prisma.brief.update({ where: { id: brief.id }, data: { status: "ANALYSING" } });

    const response = await agent
      .post(`/api/analyses/briefs/${brief.id}`)
      .expect(409);

    expect(response.body.error.code).toBe("ANALYSIS_IN_PROGRESS");
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("allows a new analysis when a previous one has been stuck for over 2 minutes", async () => {
    const { agent } = await signedInAgent();
    const brief = await createBrief(agent);
    await prisma.$executeRaw`
      UPDATE "Brief" SET status = 'ANALYSING', "updatedAt" = NOW() - INTERVAL '3 minutes'
      WHERE id = ${brief.id}`;
    generateContent.mockResolvedValueOnce({ text: JSON.stringify(validAnalysis) });

    await agent.post(`/api/analyses/briefs/${brief.id}`).expect(201);

    expect(await briefStatus(brief.id)).toBe("COMPLETED");
  });
});

describe("clarifications in the AI request", () => {
  it("sends answered questions to Gemini and no conflicting output spec", async () => {
    const { agent } = await signedInAgent();
    const brief = await createBrief(agent);
    await agent
      .post(`/api/briefs/${brief.id}/clarifications`)
      .send({ question: "Should payments be supported?", answer: "No, swaps only." })
      .expect(201);
    generateContent.mockResolvedValueOnce({ text: JSON.stringify(validAnalysis) });

    await agent.post(`/api/analyses/briefs/${brief.id}`).expect(201);

    const sent = JSON.parse(generateContent.mock.calls[0][0].contents);
    expect(sent.clarifications).toEqual([
      { question: "Should payments be supported?", answer: "No, swaps only." }
    ]);
    expect(sent).not.toHaveProperty("requiredOutput");
    expect(generateContent.mock.calls[0][0].config.systemInstruction).toMatch(/clarifications/);
  });
});

describe("analysis history", () => {
  it("lists every analysis of a brief, newest first, and returns any one in full", async () => {
    const { agent } = await signedInAgent();
    const brief = await createBrief(agent);
    const older = await seedAnalysis(brief.id, { ...validAnalysis, summary: "Older" });
    // Avoid both analyses sharing the same millisecond timestamp.
    await prisma.analysis.update({
      where: { id: older.id },
      data: { createdAt: new Date(Date.now() - 60_000) }
    });
    const newer = await seedAnalysis(brief.id, { ...validAnalysis, summary: "Newer" });

    const list = await agent.get(`/api/briefs/${brief.id}/analyses`).expect(200);

    expect(list.body.data.map((a: { id: string }) => a.id)).toEqual([newer.id, older.id]);
    expect(list.body.data[0]).toMatchObject({
      summary: "Newer",
      _count: { requirements: 2 }
    });
    expect(list.body.data[0]).not.toHaveProperty("rawResult");

    const full = await agent.get(`/api/analyses/${older.id}`).expect(200);
    expect(full.body.data).toMatchObject({ id: older.id, summary: "Older" });
    expect(full.body.data.requirements).toHaveLength(2);
  });

  it("does not expose another user's analyses", async () => {
    const { agent: owner } = await signedInAgent("owner@example.com");
    const { agent: intruder } = await signedInAgent("intruder@example.com");
    const brief = await createBrief(owner);
    const analysis = await seedAnalysis(brief.id);

    await intruder.get(`/api/briefs/${brief.id}/analyses`).expect(404);
    const response = await intruder.get(`/api/analyses/${analysis.id}`).expect(404);
    expect(response.body.error.code).toBe("ANALYSIS_NOT_FOUND");
  });
});
