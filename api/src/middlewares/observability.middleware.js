import { randomUUID } from "node:crypto";
import { logger } from "../utils/logger.js";
import { observeHttp } from "../utils/metrics.js";

// Gives every request an id (honours an incoming x-request-id), logs one line when it finishes
// and records Prometheus metrics. The route label is the Express pattern, never the raw URL.
export const observability = (req, res, next) => {
  const start = process.hrtime.bigint();
  req.id = String(req.headers["x-request-id"] || randomUUID()).slice(0, 64);
  res.setHeader("x-request-id", req.id);

  res.on("finish", () => {
    const seconds = Number(process.hrtime.bigint() - start) / 1e9;
    const route = req.route ? `${req.metricsBase || req.baseUrl || ""}${req.route.path}` : "unmatched";
    if (route !== "/health" && route !== "/metrics") observeHttp({ method: req.method, route, status: res.statusCode, seconds });
    const level = res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info";
    logger[level]("request", {
      requestId: req.id,
      method: req.method,
      path: req.originalUrl.split("?")[0],
      status: res.statusCode,
      ms: Math.round(seconds * 1000),
      userId: req.authUser?._id?.toString(),
    });
  });
  next();
};
