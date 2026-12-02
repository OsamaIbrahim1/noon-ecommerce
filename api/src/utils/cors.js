import { allowedOrigins } from "../config/env.js";

// In development the app is often opened through a LAN/WSL address (e.g. http://172.20.128.1:3001),
// so loopback and private-network origins are accepted unless NODE_ENV=production.
const PRIVATE_HOST =
  /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/;

const isDevOrigin = (origin) => {
  if (process.env.NODE_ENV === "production") return false;
  try {
    return PRIVATE_HOST.test(new URL(origin).hostname);
  } catch {
    return false;
  }
};

export const corsOptions = {
  origin: (origin, callback) => {
    // no Origin header = curl / server-to-server / Postman
    if (!origin || allowedOrigins().includes(origin) || isDevOrigin(origin)) {
      return callback(null, true);
    }
    // Not allowed: send no CORS headers (the browser blocks it) instead of a 500 error.
    callback(null, false);
  },
  methods: "GET,POST,PUT,DELETE,PATCH",
  credentials: true,
};
