// Admins cannot be created through the public sign-up (it always creates a "user").
// Usage:  ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='StrongPass1' npm run seed:admin
import bcryptjs from "bcryptjs";
import mongoose from "mongoose";
import "../src/config/env.js";
import User from "../DB/models/user.model.js";
import { saltRounds } from "../src/config/env.js";

const { ADMIN_EMAIL, ADMIN_PASSWORD, CONNECTION_URL_HOST } = process.env;
const role = process.env.ADMIN_ROLE === "admin" ? "admin" : "superadmin";

if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !CONNECTION_URL_HOST) {
  console.error("Set ADMIN_EMAIL, ADMIN_PASSWORD and CONNECTION_URL_HOST");
  process.exit(1);
}

await mongoose.connect(CONNECTION_URL_HOST);
const email = ADMIN_EMAIL.toLowerCase();
const password = bcryptjs.hashSync(ADMIN_PASSWORD, saltRounds());

await User.findOneAndUpdate(
  { email },
  {
    $set: { role, password, isEmailVerified: true, isDeleted: false },
    $setOnInsert: { username: "admin", phoneNumber: "01000000000", address: "HQ", age: 30 },
  },
  { upsert: true }
);
console.log(`${role} ready: ${email}`);
await mongoose.disconnect();
