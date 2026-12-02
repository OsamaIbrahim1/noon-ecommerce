import cache from "../utils/cache.js";

// Anything that can change what the storefront shows (catalogue, stock, ratings) clears the "catalog:" keys
// after a successful write. One middleware instead of a call in every controller.
const WATCHED = ["/product", "/category", "/subCategory", "/brand", "/order", "/review"];

export const invalidateCatalogOnWrite = (req, res, next) => {
  if (req.method !== "GET" && req.method !== "OPTIONS" && WATCHED.some((p) => req.path.startsWith(p))) {
    res.on("finish", () => {
      if (res.statusCode < 400) cache.invalidate("catalog:");
    });
  }
  next();
};
