// Background e-mail delivery.
// With REDIS_URL (and the bullmq package) e-mails go through a durable BullMQ queue with retries and
// exponential backoff, processed by a worker. Without Redis they are sent in the background in-process
// with the same retry policy, so a slow SMTP server never blocks (or fails) an HTTP request.
import sendEmailService from "../modules/services/send-email.service.js";
import { logger } from "./logger.js";
import { inc } from "./metrics.js";

const ATTEMPTS = 4;
const BASE_DELAY_MS = Number(process.env.EMAIL_RETRY_DELAY_MS) || 2000;
let queue = null;
let worker = null;
let bullTried = false;

const connection = () => {
  const url = new URL(process.env.REDIS_URL);
  return {
    host: url.hostname,
    port: Number(url.port) || 6379,
    username: url.username || undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    tls: url.protocol === "rediss:" ? {} : undefined,
    maxRetriesPerRequest: null,
  };
};

const getQueue = async () => {
  if (queue || bullTried || !process.env.REDIS_URL) return queue;
  bullTried = true;
  try {
    const { Queue } = await import("bullmq");
    queue = new Queue("emails", {
      connection: connection(),
      defaultJobOptions: { attempts: ATTEMPTS, backoff: { type: "exponential", delay: BASE_DELAY_MS }, removeOnComplete: 100, removeOnFail: 500 },
    });
    queue.on("error", (err) => logger.warn("email queue error", { error: err.message }));
    logger.info("email queue using bullmq");
  } catch (err) {
    logger.warn("REDIS_URL is set but bullmq could not be loaded; sending e-mails in-process", { error: err.message });
  }
  return queue;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const sendWithRetry = async (payload) => {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      const ok = await sendEmailService(payload);
      if (ok) { inc("emails_total", { result: "sent" }); return true; }
      throw new Error("mail server did not accept the message");
    } catch (err) {
      logger.warn("email attempt failed", { attempt, to: payload.to, error: err.message });
      if (attempt < ATTEMPTS) await sleep(BASE_DELAY_MS * 2 ** (attempt - 1));
    }
  }
  inc("emails_total", { result: "failed" });
  logger.error("email gave up", { to: payload.to, subject: payload.subject });
  return false;
};

// Returns true once the message is accepted for delivery (not once it is delivered).
export const enqueueEmail = async (payload) => {
  const q = await getQueue();
  if (q) {
    try {
      await q.add("send", payload);
      inc("emails_total", { result: "queued" });
      return true;
    } catch (err) {
      logger.warn("could not enqueue e-mail, sending in-process", { error: err.message });
    }
  }
  if (process.env.EMAIL_DISABLED === "true") return sendEmailService(payload); // dev/tests: log it, no retry timers
  // Serverless platforms freeze the process after the response, so a background send would be lost: wait for it there.
  if (process.env.VERCEL || process.env.EMAIL_SYNC === "true") return sendWithRetry(payload);
  sendWithRetry(payload); // fire and forget
  return true;
};

// Called once from index.js: starts the BullMQ worker in this process when Redis is configured.
export const startEmailWorker = async () => {
  if (worker || !process.env.REDIS_URL) return false;
  try {
    const { Worker } = await import("bullmq");
    worker = new Worker(
      "emails",
      async (job) => {
        const ok = await sendEmailService(job.data);
        if (!ok) throw new Error("mail server did not accept the message");
        inc("emails_total", { result: "sent" });
      },
      { connection: connection(), concurrency: 5 }
    );
    worker.on("failed", (job, err) => logger.warn("email job failed", { id: job?.id, attempts: job?.attemptsMade, error: err.message }));
    logger.info("email worker started");
    return true;
  } catch (err) {
    logger.warn("could not start email worker", { error: err.message });
    return false;
  }
};

export const stopQueue = async () => {
  await Promise.allSettled([worker?.close(), queue?.close()]);
};
