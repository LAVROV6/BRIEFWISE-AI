import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    // Applies migrations to the test database once per run.
    globalSetup: ["./test/global-setup.ts"],
    // Sets env vars in each worker before src/config/env.ts is imported.
    setupFiles: ["./test/setup-env.ts"],
    // All test files share one database, so run them one at a time.
    fileParallelism: false
  }
});
