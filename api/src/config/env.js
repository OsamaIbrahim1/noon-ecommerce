import dotenv from "dotenv";

dotenv.config();

// Fail fast: a missing secret should stop the server at boot, not break a request at 3 a.m.
const REQUIRED = [
  "CONNECTION_URL_HOST",
  "TOKEN_PREFIX",
  "JWT_SECRET_LOGIN",
  "JWT_SECRET_VERIFICATION",
  "RESET_TOKEN_SECRET",
];

export function assertEnv(env = process.env) {
  const missing = REQUIRED.filter((key) => !env[key]);
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
}

export const saltRounds = () => Number(process.env.SALT_ROUNDS) || 10;

export const allowedOrigins = () =>
  (process.env.CORS_ORIGINS || "http://localhost:3000,http://localhost:3001")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
