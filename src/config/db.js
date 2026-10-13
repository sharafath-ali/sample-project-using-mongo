// ============================================================
// 📁 src/config/db.js
// PURPOSE: Database connection configuration
// CONCEPT: Centralize all DB connection logic here so every
//          other file just imports a ready-to-use connection.
// ============================================================

const mongoose = require("mongoose");

/**
 * connectDB()
 * - Reads MONGO_URI from environment
 * - Connects mongoose to MongoDB
 * - Exits process on failure (fail-fast strategy)
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);

    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);

    // Mongoose connection events (good to know!)
    mongoose.connection.on("disconnected", () => {
      console.warn("⚠️  MongoDB disconnected");
    });

    mongoose.connection.on("error", (err) => {
      console.error("❌ MongoDB error:", err);
    });
  } catch (error) {
    console.error(`❌ MongoDB connection failed: ${error.message}`);
    process.exit(1); // Stop the server – no DB means no app
  }
};

module.exports = connectDB;
