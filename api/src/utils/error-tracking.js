// Optional Sentry. Set SENTRY_DSN to enable; without it (or without the package installed) every call is a no-op.
import { logger } from "./logger.js";

let sentry = null;

export const initErrorTracking = async () => {
  if (!process.env.SENTRY_DSN) return false;
  try {
    const mod = await import("@sentry/node");
    mod.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.NODE_ENV || "development",
      tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE) || 0,
    });
    sentry = mod;
    logger.info("error tracking enabled", { provider: "sentry" });
    return true;
  } catch (err) {
    logger.warn("SENTRY_DSN is set but @sentry/node could not be loaded", { error: err.message });
    return false;
  }
};

export const captureException = (err, context = {}) => {
  if (!sentry) return;
  sentry.withScope((scope) => {
    Object.entries(context).forEach(([k, v]) => scope.setExtra(k, v));
    sentry.captureException(err);
  });
};
