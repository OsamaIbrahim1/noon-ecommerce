import mongoose from "mongoose";

const db_connection = async () => {
  try {
    await mongoose.connect(process.env.CONNECTION_URL_HOST);
    console.log("Database connected");
  } catch (err) {
    // A server without a database is useless: stop instead of serving 500s.
    console.error("Database connection error:", err.message);
    process.exit(1);
  }
};
export default db_connection;
