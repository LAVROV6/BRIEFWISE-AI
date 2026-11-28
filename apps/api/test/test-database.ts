import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "dotenv";

const rootEnvPath = fileURLToPath(new URL("../../../.env", import.meta.url));

/**
 * The tests truncate tables, so they must never point at a real database.
 * Uses TEST_DATABASE_URL when set. Otherwise it takes DATABASE_URL from the
 * repo-root .env and swaps the database name for "briefwise_test".
 */
export function resolveTestDatabaseUrl(): string {
  const explicit = process.env.TEST_DATABASE_URL;

  if (explicit) {
    assertIsTestDatabase(explicit);
    return explicit;
  }

  const rootEnv = existsSync(rootEnvPath)
    ? parse(readFileSync(rootEnvPath))
    : {};
  const base = rootEnv.DATABASE_URL;

  if (!base) {
    throw new Error(
      "Set TEST_DATABASE_URL, or DATABASE_URL in the repo-root .env, to run the API tests."
    );
  }

  const url = new URL(base);
  url.pathname = "/briefwise_test";

  return url.toString();
}

export function assertIsTestDatabase(databaseUrl: string) {
  const databaseName = new URL(databaseUrl).pathname.slice(1);

  if (!databaseName.endsWith("_test")) {
    throw new Error(
      `Refusing to run tests against database "${databaseName}". Its name must end in "_test".`
    );
  }
}
