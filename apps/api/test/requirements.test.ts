import { beforeEach, describe, expect, it } from "vitest";
import {
  createBrief,
  prisma,
  resetDatabase,
  seedAnalysis,
  signedInAgent
} from "./helpers.js";

beforeEach(resetDatabase);

async function setup() {
  const { agent } = await signedInAgent("owner@example.com");
  const brief = await createBrief(agent);
  const analysis = await seedAnalysis(brief.id);
  return { agent, requirement: analysis.requirements[0] };
}

describe("PATCH /api/requirements/:id", () => {
  it("starts as PROPOSED and can be accepted or rejected", async () => {
    const { agent, requirement } = await setup();
    expect(requirement.status).toBe("PROPOSED");

    const accepted = await agent
      .patch(`/api/requirements/${requirement.id}`)
      .send({ status: "ACCEPTED" })
      .expect(200);
    expect(accepted.body.data.status).toBe("ACCEPTED");

    const rejected = await agent
      .patch(`/api/requirements/${requirement.id}`)
      .send({ status: "REJECTED" })
      .expect(200);
    expect(rejected.body.data.status).toBe("REJECTED");
  });

  it("edits the description, type and priority", async () => {
    const { agent, requirement } = await setup();

    const response = await agent
      .patch(`/api/requirements/${requirement.id}`)
      .send({
        description: "  Students can list a textbook with a photo.  ",
        type: "NON_FUNCTIONAL",
        priority: "CRITICAL"
      })
      .expect(200);

    expect(response.body.data).toMatchObject({
      id: requirement.id,
      description: "Students can list a textbook with a photo.",
      type: "NON_FUNCTIONAL",
      priority: "CRITICAL"
    });
  });

  it.each([
    [{}],
    [{ status: "DONE" }],
    [{ priority: "URGENT" }],
    [{ description: "   " }],
    [{ description: "x".repeat(2001) }],
    [{ analysisId: "someone-else" }]
  ])("rejects invalid input %j", async (body) => {
    const { agent, requirement } = await setup();

    const response = await agent
      .patch(`/api/requirements/${requirement.id}`)
      .send(body)
      .expect(400);

    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("does not let another user edit a requirement", async () => {
    const { requirement } = await setup();
    const { agent: intruder } = await signedInAgent("intruder@example.com");

    await intruder
      .patch(`/api/requirements/${requirement.id}`)
      .send({ status: "REJECTED" })
      .expect(404);

    const stored = await prisma.requirement.findUniqueOrThrow({ where: { id: requirement.id } });
    expect(stored.status).toBe("PROPOSED");
  });
});

describe("DELETE /api/requirements/:id", () => {
  it("deletes the requirement", async () => {
    const { agent, requirement } = await setup();

    await agent.delete(`/api/requirements/${requirement.id}`).expect(204);
    await agent.delete(`/api/requirements/${requirement.id}`).expect(404);

    expect(await prisma.requirement.count({ where: { id: requirement.id } })).toBe(0);
  });

  it("does not let another user delete a requirement", async () => {
    const { requirement } = await setup();
    const { agent: intruder } = await signedInAgent("intruder@example.com");

    const response = await intruder.delete(`/api/requirements/${requirement.id}`).expect(404);

    expect(response.body.error.code).toBe("REQUIREMENT_NOT_FOUND");
    expect(await prisma.requirement.count({ where: { id: requirement.id } })).toBe(1);
  });
});
