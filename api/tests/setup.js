import { beforeAll, afterAll, beforeEach } from "vitest";
import mongoose from "mongoose";

// Must be set before the app modules read process.env.
process.env.CONNECTION_URL_HOST =
  process.env.TEST_MONGO_URL || "mongodb://127.0.0.1:27017/noon_test";
process.env.TOKEN_PREFIX = "Bearer_";
process.env.JWT_SECRET_LOGIN = "test-login-secret";
process.env.JWT_SECRET_VERIFICATION = "test-verify-secret";
process.env.RESET_TOKEN_SECRET = "test-reset-secret";
process.env.SALT_ROUNDS = "4"; // fast hashing in tests
process.env.EMAIL_DISABLED = "true";
process.env.CACHE_DISABLED = "true"; // cache has its own test file; elsewhere tests write straight to the DB
process.env.AUTH_RATE_LIMIT = "10000";
process.env.STRIPE_SECRET_KEY = "sk_test_dummy_key_for_signature_tests";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_secret";
process.env.PAYMOB_HMAC_SECRET = "paymob-test-hmac-secret";

// Tests must never touch real services, even when a developer's local .env has real keys.
// dotenv does not override variables that already exist, so blank values here win over .env.
for (const key of [
  "PAYMOB_SECRET_KEY", "PAYMOB_PUBLIC_KEY", "PAYMOB_INTEGRATION_ID",
  "CLOUD_NAME", "API_KEY", "API_SECRET",
  "REDIS_URL", "SENTRY_DSN", "METRICS_TOKEN",
]) process.env[key] = "";
process.env.AUTO_VERIFY_EMAIL = "false";

beforeAll(async () => {
  await mongoose.connect(process.env.CONNECTION_URL_HOST);
});

beforeEach(async () => {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
