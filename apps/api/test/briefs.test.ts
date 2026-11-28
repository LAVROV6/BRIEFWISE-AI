import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import {
  AUTH_COOKIE,
  app,
  createBrief,
  prisma,
  resetDatabase,
  signedInAgent,
  validBrief
} from "./helpers.js";

beforeEach(resetDatabase);

describe("requireAuth", () => {
  it("rejects requests without a cookie", async () => {
    const response = await request(app).get("/api/briefs").expect(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it.each([
    ["a malformed token", () => "not-a-jwt"],
    ["a token signed with another secret", () =>
      jwt.sign({ sub: "user-1" }, "a-different-secret-that-is-32-chars-long")],
    ["an expired token", () =>
      jwt.sign({ sub: "user-1" }, process.env.JWT_SECRET!, { expiresIn: -10 })],
    ["a token without a subject", () =>
      jwt.sign({ email: "x@example.com" }, process.env.JWT_SECRET!)]
  ])("rejects %s", async (_label, makeToken) => {
    const response = await request(app)
      .get("/api/briefs")
      .set("Cookie", `${AUTH_COOKIE}=${makeToken()}`)
      .expect(401);

    expect(response.body.error.code).toBe("INVALID_TOKEN");
  });
});

describe("briefs CRUD", () => {
  it("creates a brief with trimmed input owned by the current user", async () => {
    const { agent, user } = await signedInAgent();

    const response = await agent
      .post("/api/briefs")
      .send({ title: `  ${validBrief.title}  `, content: `\n${validBrief.content}\n` })
      .expect(201);

    expect(response.body.data).toMatchObject({
      title: validBrief.title,
      content: validBrief.content,
      status: "PENDING"
    });

    const stored = await prisma.brief.findUniqueOrThrow({
      where: { id: response.body.data.id }
    });
    expect(stored.userId).toBe(user.id);
  });

  it.each([
    [{ title: "ab", content: validBrief.content }],
    [{ title: validBrief.title, content: "too short" }],
    [{ title: "x".repeat(121), content: validBrief.content }],
    [{ title: validBrief.title }],
    [{ title: 123, content: validBrief.content }]
  ])("rejects invalid input %j", async (body) => {
    const { agent } = await signedInAgent();

    const response = await agent.post("/api/briefs").send(body).expect(400);

    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(await prisma.brief.count()).toBe(0);
  });

  it("lists only the current user's briefs, most recently updated first", async () => {
    const { agent } = await signedInAgent("a@example.com");
    const { agent: otherAgent } = await signedInAgent("b@example.com");

    const first = await createBrief(agent, { ...validBrief, title: "First brief" });
    const second = await createBrief(agent, { ...validBrief, title: "Second brief" });
    await createBrief(otherAgent, { ...validBrief, title: "Someone else's brief" });

    const response = await agent.get("/api/briefs").expect(200);

    expect(response.body.data.map((brief: { id: string }) => brief.id)).toEqual([
      second.id,
      first.id
    ]);
  });

  it("returns a brief with an empty analyses list before it is analysed", async () => {
    const { agent } = await signedInAgent();
    const brief = await createBrief(agent);

    const response = await agent.get(`/api/briefs/${brief.id}`).expect(200);

    expect(response.body.data).toMatchObject({ id: brief.id, analyses: [] });
  });

  it("deletes a brief", async () => {
    const { agent } = await signedInAgent();
    const brief = await createBrief(agent);

    await agent.delete(`/api/briefs/${brief.id}`).expect(204);
    await agent.get(`/api/briefs/${brief.id}`).expect(404);
  });

  it("returns 404 for a brief that does not exist", async () => {
    const { agent } = await signedInAgent();

    const response = await agent.get("/api/briefs/does-not-exist").expect(404);
    expect(response.body.error.code).toBe("BRIEF_NOT_FOUND");
  });
});

describe("brief ownership", () => {
  it("does not let another user read or delete a brief", async () => {
    const { agent: owner } = await signedInAgent("owner@example.com");
    const { agent: intruder } = await signedInAgent("intruder@example.com");
    const brief = await createBrief(owner);

    await intruder.get(`/api/briefs/${brief.id}`).expect(404);
    await intruder.delete(`/api/briefs/${brief.id}`).expect(404);

    expect(await prisma.brief.count({ where: { id: brief.id } })).toBe(1);
  });
});
