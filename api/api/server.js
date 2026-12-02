// Vercel serverless entry (no card needed on the Hobby plan). `npm start` / Docker keep using ../index.js.
// Serverless limits: no background worker and no cron here, so e-mails are sent before the response
// (EMAIL is retried inline) and expired coupons are simply rejected at checkout.
import mongoose from "mongoose";
import { assertEnv } from "../src/config/env.js";
import { createApp } from "../src/app.js";

assertEnv();
const app = createApp();
let connecting;

export default async function handler(req, res) {
  if (mongoose.connection.readyState !== 1) {
    connecting ||= mongoose.connect(process.env.CONNECTION_URL_HOST, { serverSelectionTimeoutMS: 8000 }).finally(() => { connecting = null; });
    await connecting;
  }
  return app(req, res);
}
