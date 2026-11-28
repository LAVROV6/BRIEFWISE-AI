import { resolveTestDatabaseUrl } from "./test-database.js";

// src/config/env.ts validates process.env when it is first imported, and
// dotenv never overrides variables that are already set.
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = resolveTestDatabaseUrl();
process.env.WEB_ORIGIN = "http://localhost:3001";
process.env.JWT_SECRET = "test-only-secret-that-is-at-least-32-characters";
process.env.JWT_EXPIRES_IN = "1h";
process.env.GEMINI_API_KEY = "test-gemini-key";
process.env.GEMINI_MODEL = "test-gemini-model";
