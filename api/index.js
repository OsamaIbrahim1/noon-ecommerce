import { assertEnv } from "./src/config/env.js";
import db_connection from "./DB/connection.js";
import { createApp } from "./src/app.js";
import { cronToChangeExpiredCoupons } from "./src/utils/crons.js";
import { logger } from "./src/utils/logger.js";
import { initErrorTracking, captureException } from "./src/utils/error-tracking.js";
import { startEmailWorker, stopQueue } from "./src/utils/queue.js";

assertEnv();
await initErrorTracking();

const port = Number(process.env.PORT) || 3000;
const app = createApp();

await db_connection();
cronToChangeExpiredCoupons();
await startEmailWorker();

const server = app.listen(port, () => {
  logger.info("API listening", { port, docs: `http://localhost:${port}/docs` });
});

const shutdown = () =>
  server.close(async () => {
    await stopQueue();
    process.exit(0);
  });
process.on("unhandledRejection", (reason) => {
  logger.error("unhandledRejection", { error: reason });
  captureException(reason instanceof Error ? reason : new Error(String(reason)));
});
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
