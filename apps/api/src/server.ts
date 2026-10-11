
import { app } from "./app.js";
import { env } from "./config/env.js";

const server = app.listen(env.API_PORT, () => {
  console.log(`Briefwise API running on port ${env.API_PORT}`);
});

function shutdown() {
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
