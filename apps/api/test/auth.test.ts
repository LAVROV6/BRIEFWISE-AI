import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import {
  AUTH_COOKIE,
  app,
  getCookie,
  prisma,
  resetDatabase,
  signedInAgent
} from "./helpers.js";

beforeEach(resetDatabase);

describe("POST /api/auth/register", () => {
  it("creates the user, hashes the password and sets an httpOnly auth cookie", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ email: "  New.User@Example.com ", password: "correct-horse-battery" })
      .expect(201);

    expect(response.body.user).toEqual({
      id: expect.any(String),
      email: "new.user@example.com"
    });
    expect(response.body.user).not.toHaveProperty("passwordHash");

    const cookie = getCookie(response, AUTH_COOKIE);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);

    const stored = await prisma.user.findUniqueOrThrow({
      where: { email: "new.user@example.com" }
    });
    expect(stored.passwordHash).not.toBe("correct-horse-battery");
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$12\$/);
  });

  it.each([
    [{ email: "not-an-email", password: "correct-horse-battery" }, "valid email"],
    [{ email: "user@example.com", password: "short" }, "at least 8"],
    [{}, "valid email"]
  ])("rejects invalid input %j", async (body, message) => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(body)
      .expect(400);

    expect(response.body.message).toContain(message);
    expect(await prisma.user.count()).toBe(0);
  });

  it("rejects a duplicate email regardless of case", async () => {
    await signedInAgent("taken@example.com");

    const response = await request(app)
      .post("/api/auth/register")
      .send({ email: "TAKEN@example.com", password: "another-password" })
      .expect(409);

    expect(response.body.message).toMatch(/already exists/);
    expect(await prisma.user.count()).toBe(1);
  });
});

describe("POST /api/auth/login", () => {
  beforeEach(async () => {
    await signedInAgent("student@example.com", "correct-horse-battery");
  });

  it("signs in with valid credentials and issues a token for that user", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "Student@Example.com", password: "correct-horse-battery" })
      .expect(200);

    expect(response.body.user.email).toBe("student@example.com");

    const cookie = getCookie(response, AUTH_COOKIE)!;
    const token = cookie.split(";")[0].split("=")[1];
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as jwt.JwtPayload;
    expect(payload.sub).toBe(response.body.user.id);
  });

  it("returns the same 401 for a wrong password and an unknown email", async () => {
    const wrongPassword = await request(app)
      .post("/api/auth/login")
      .send({ email: "student@example.com", password: "wrong-password" })
      .expect(401);

    const unknownEmail = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: "correct-horse-battery" })
      .expect(401);

    expect(wrongPassword.body).toEqual(unknownEmail.body);
    expect(getCookie(wrongPassword, AUTH_COOKIE)).toBeUndefined();
  });

  it("rejects missing credentials", async () => {
    await request(app).post("/api/auth/login").send({}).expect(400);
  });
});

describe("POST /api/auth/logout", () => {
  it("clears the cookie so protected routes reject the session", async () => {
    const { agent } = await signedInAgent();
    await agent.get("/api/briefs").expect(200);

    const response = await agent.post("/api/auth/logout").expect(200);
    expect(getCookie(response, AUTH_COOKIE)).toMatch(/Expires=Thu, 01 Jan 1970/);

    await agent.get("/api/briefs").expect(401);
  });
});

describe("GET /api/auth/me", () => {
  it("returns the signed-in user", async () => {
    const { agent, user } = await signedInAgent("me@example.com");

    const response = await agent.get("/api/auth/me").expect(200);

    expect(response.body.data).toEqual({ id: user.id, email: "me@example.com" });
  });

  it("returns 401 without a session", async () => {
    const response = await request(app).get("/api/auth/me").expect(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("returns 401 when the user behind a valid token no longer exists", async () => {
    const { agent, user } = await signedInAgent();
    await prisma.user.delete({ where: { id: user.id } });

    await agent.get("/api/auth/me").expect(401);
  });
});
