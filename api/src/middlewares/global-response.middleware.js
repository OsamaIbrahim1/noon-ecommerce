import { logger } from "../utils/logger.js";
import { captureException } from "../utils/error-tracking.js";
import { inc } from "../utils/metrics.js";

// Single error responder. Accepts Error objects, plain { message, cause } objects and strings,
// so a controller can never hang a request by calling next() with the "wrong" shape.
export const globalResponse = (err, req, res, next) => {
  const status = Number(err?.cause) || err?.status || 500;
  const message = typeof err === "string" ? err : err?.message || "Internal server error";

  if (res.headersSent) return next(err);

  if (status >= 500) {
    // unexpected failure: keep the stack for the logs, never send it to the client
    logger.error("unhandled error", { requestId: req.id, path: req.originalUrl?.split("?")[0], error: err });
    inc("errors_total", { type: "unhandled" });
    captureException(err instanceof Error ? err : new Error(message), { requestId: req.id, path: req.originalUrl });
  }

  res.status(status >= 400 && status < 600 ? status : 500).json({
    success: false,
    message: "error",
    error_msg: message,
    ...(typeof err?.code === "string" && /^[A-Z_]+$/.test(err.code) && { code: err.code }), // machine-readable reason, e.g. EMAIL_NOT_VERIFIED
  });
  // keep the chain going so rollback middlewares can clean up
  req.handledError = err;
  next();
};
