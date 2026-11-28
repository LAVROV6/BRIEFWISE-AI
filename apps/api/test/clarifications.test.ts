import { beforeEach, describe, expect, it } from "vitest";
import { createBrief, prisma, resetDatabase, signedInAgent } from "./helpers.js";

beforeEach(resetDatabase);

const answer = {
  question: "Should the platform handle payments?",
  answer: "No. Students arrange payment themselves."
};

describe("clarifications (answers to the AI's questions)", () => {
  it("saves an answer and includes it on the brief detail", async () => {
    const { agent } = await signedInAgent();
    const brief = await createBrief(agent);

    const created = await agent
      .post(`/api/briefs/${brief.id}/clarifications`)
      .send({ question: `  ${answer.question} `, answer: answer.answer })
      .expect(201);

    expect(created.body.data).toMatchObject({ briefId: brief.id, ...answer });

    const detail = await agent.get(`/api/briefs/${brief.id}`).expect(200);
    expect(detail.body.data.clarifications).toEqual([
      expect.objectContaining({ id: created.body.data.id, ...answer })
    ]);
  });

  it.each([
    [{ question: answer.question }],
    [{ question: "", answer: "Yes" }],
    [{ question: answer.question, answer: "   " }],
    [{ question: answer.question, answer: "x".repeat(2001) }]
  ])("rejects invalid input %j", async (body) => {
    const { agent } = await signedInAgent();
    const brief = await createBrief(agent);

    await agent.post(`/api/briefs/${brief.id}/clarifications`).send(body).expect(400);
    expect(await prisma.clarification.count()).toBe(0);
  });

  it("does not let another user add or delete answers", async () => {
    const { agent: owner } = await signedInAgent("owner@example.com");
    const { agent: intruder } = await signedInAgent("intruder@example.com");
    const brief = await createBrief(owner);
    const created = await owner
      .post(`/api/briefs/${brief.id}/clarifications`)
      .send(answer)
      .expect(201);

    await intruder.post(`/api/briefs/${brief.id}/clarifications`).send(answer).expect(404);
    await intruder
      .delete(`/api/briefs/${brief.id}/clarifications/${created.body.data.id}`)
      .expect(404);

    expect(await prisma.clarification.count()).toBe(1);
  });

  it("deletes an answer", async () => {
    const { agent } = await signedInAgent();
    const brief = await createBrief(agent);
    const created = await agent
      .post(`/api/briefs/${brief.id}/clarifications`)
      .send(answer)
      .expect(201);

    await agent
      .delete(`/api/briefs/${brief.id}/clarifications/${created.body.data.id}`)
      .expect(204);

    expect(await prisma.clarification.count()).toBe(0);
  });

  it("limits a brief to 50 answers", async () => {
    const { agent } = await signedInAgent();
    const brief = await createBrief(agent);
    await prisma.clarification.createMany({
      data: Array.from({ length: 50 }, (_, i) => ({
        briefId: brief.id,
        question: `Question ${i}`,
        answer: `Answer ${i}`
      }))
    });

    const response = await agent
      .post(`/api/briefs/${brief.id}/clarifications`)
      .send(answer)
      .expect(409);

    expect(response.body.error.code).toBe("CLARIFICATION_LIMIT_REACHED");
  });

  it("removes answers when the brief is deleted", async () => {
    const { agent } = await signedInAgent();
    const brief = await createBrief(agent);
    await agent.post(`/api/briefs/${brief.id}/clarifications`).send(answer).expect(201);

    await agent.delete(`/api/briefs/${brief.id}`).expect(204);

    expect(await prisma.clarification.count()).toBe(0);
  });
});
