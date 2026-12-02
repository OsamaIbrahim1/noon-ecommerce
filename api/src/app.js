import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import expressAsyncHandler from "express-async-handler";
import swaggerUi from "swagger-ui-express";

import * as routers from "./modules/index.routes.js";
import { globalResponse } from "./middlewares/global-response.middleware.js";
import { rollbackSavedDocuments } from "./middlewares/rollback-saved-Documents.js";
import { rollbackUploadedFiles } from "./middlewares/rollback-uploaded-files.middleware.js";
import { corsOptions } from "./utils/cors.js";
import { stripeWebhook } from "./modules/Order/order.controller.js";
import { openApiSpec } from "./docs/openapi.js";
import mongoose from "mongoose";
import { observability } from "./middlewares/observability.middleware.js";
import { invalidateCatalogOnWrite } from "./middlewares/cache-invalidation.middleware.js";
import { renderMetrics } from "./utils/metrics.js";

// Builds the Express app without starting it (no DB connection, no listen, no cron),
// so the same app can be used by the server and by the test suite.
// Remembers where a router is mounted: Express resets req.baseUrl when an error handler runs,
// and the metrics middleware needs the full route pattern ("/product/getProductById/:productId").
const mountedAt = (prefix) => (req, res, next) => {
  req.metricsBase = prefix;
  next();
};

export const createApp = () => {
  const app = express();

  app.set("trust proxy", 1); // behind Render/Railway/nginx: correct client IP for rate limiting
  app.use(observability);
  app.use(helmet({ contentSecurityPolicy: false })); // JSON API: CSP is irrelevant and would break Swagger UI
  app.use(cors(corsOptions));

  // Must come BEFORE express.json(): Stripe signs the raw request body.
  app.post(
    "/order/webhook",
    express.raw({ type: "application/json" }),
    expressAsyncHandler(stripeWebhook)
  );

  app.use(express.json({ limit: "100kb" }));

  // Brute-force protection for credentials endpoints.
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: Number(process.env.AUTH_RATE_LIMIT) || 50,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error_msg: "Too many attempts, try again later" },
  });
  app.use(["/auth/signin", "/auth/signup", "/auth/forgetPassword", "/auth/resendVerification"], authLimiter);

  app.use(invalidateCatalogOnWrite);

  // liveness: the process is up. readiness: the database is reachable (use it for load-balancer checks).
  app.get("/health", (req, res) => res.json({ status: "ok" }));
  app.get("/health/ready", (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ status: ready ? "ready" : "not_ready", db: ready ? "up" : "down" });
  });

  // Prometheus scrape endpoint. Set METRICS_TOKEN to require "Authorization: Bearer <token>";
  // in production it stays hidden (404) until a token is configured.
  app.get("/metrics", (req, res) => {
    const token = process.env.METRICS_TOKEN;
    if (!token && process.env.NODE_ENV === "production") return res.status(404).json({ success: false, message: "Not Found" });
    if (token && req.headers.authorization !== `Bearer ${token}`) return res.status(401).json({ success: false, message: "Unauthorized" });
    res.type("text/plain; version=0.0.4").send(renderMetrics());
  });
  app.get("/docs.json", (req, res) => res.json(openApiSpec));
  app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use("/auth", mountedAt("/auth"), routers.userRouter);
  app.use("/category", mountedAt("/category"), routers.categoryRouter);
  app.use("/subCategory", mountedAt("/subCategory"), routers.subCategoryRouter);
  app.use("/brand", mountedAt("/brand"), routers.brandRouter);
  app.use("/product", mountedAt("/product"), routers.productRouter);
  app.use("/cart", mountedAt("/cart"), routers.cartRouter);
  app.use("/coupon", mountedAt("/coupon"), routers.couponRouter);
  app.use("/order", mountedAt("/order"), routers.orderRouter);
  app.use("/review", mountedAt("/review"), routers.reviewRouter);
  app.use("/wishlist", mountedAt("/wishlist"), routers.wishlistRouter);

  app.use("*", (req, res) => {
    res.status(404).json({ success: false, message: "Not Found" });
  });

  app.use(globalResponse, rollbackUploadedFiles, rollbackSavedDocuments);

  return app;
};
