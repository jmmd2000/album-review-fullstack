import { env } from "@/config/env";
import { startErrorReporting } from "@/config/errorReporting";
import { serve } from "@hono/node-server";
import { app } from "./app";
import { logger } from "@/config/logger";
import { JobService } from "@/api/services/JobService";
import { JobScheduler } from "@/api/services/JobScheduler";
import { ListeningService } from "@/api/services/ListeningService";

// Re-exported so the frontend RPC client can import the API's type from this package.
export type { AppType } from "./app";

// Docker kills the process 10 seconds after the stop signal
const STOP_LIMIT_MS = 8000;

startErrorReporting();

const server = serve({ fetch: app.fetch, port: env.PORT }, info => {
  console.log(`Server is running on port ${info.port}`);
});

JobScheduler.start();
ListeningService.start();

// Lets the running requests finish. Background jobs are not waited for.
process.once("SIGTERM", () => {
  logger.info("Stop signal received");
  setTimeout(() => {
    logger.warn("Stopped with requests still running");
    process.exit(1);
  }, STOP_LIMIT_MS);

  JobService.closeStreams();
  server.close(() => {
    logger.info("Stopped");
    process.exit(0);
  });
});
