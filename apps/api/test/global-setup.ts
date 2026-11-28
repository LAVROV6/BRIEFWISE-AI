import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolveTestDatabaseUrl } from "./test-database.js";

export default function globalSetup() {
  const schemaPath = fileURLToPath(
    new URL("../../../prisma/schema.prisma", import.meta.url)
  );

  // Creates the test database if needed and applies all migrations.
  execFileSync(
    "npx",
    ["prisma", "migrate", "deploy", "--schema", schemaPath],
    {
      env: { ...process.env, DATABASE_URL: resolveTestDatabaseUrl() },
      stdio: "inherit"
    }
  );
}
