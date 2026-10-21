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
    // ─── CONNECTION POOLING (Mongoose built-in) ───────────────────────────────
    // Mongoose automatically manages a connection pool via the MongoDB driver.
    // Unlike PostgreSQL (pg.Pool) which requires explicit pool setup, Mongoose
    // handles pooling transparently.
    //
    // Comparison:
    //   Feature             PostgreSQL (pg.Pool)       Mongoose / MongoDB
    //   ─────────────────   ──────────────────────     ──────────────────────
    //   Pooling             Explicit (new Pool({}))    Built-in
    //   Default pool size   10                         5
    //   Config location     Pool constructor           mongoose.connect()
    //
    // To customize the pool, pass options to mongoose.connect():
    //
    //   const conn = await mongoose.connect(process.env.MONGO_URI, {
    //     maxPoolSize        : 10,    // Max concurrent connections (default: 5)
    //     minPoolSize        : 2,     // Keep at least N connections alive
    //     serverSelectionTimeoutMS: 5000,  // Timeout if no server found
    //     socketTimeoutMS    : 45000, // How long a socket can stay idle
    //     connectTimeoutMS   : 10000, // Timeout for initial connection
    //   });
    // ─────────────────────────────────────────────────────────────────────────

    const conn = await mongoose.connect(process.env.MONGO_URI);

    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);

    // Mongoose connection events (good to know!)
    mongoose.connection.on("disconnected", () => {
      console.warn("⚠️  MongoDB disconnected");
    });
    // Fires when Mongoose loses the connection to MongoDB (e.g., network drop, MongoDB server restart). Without this, your app would silently fail on DB operations with no clear log of why.

    mongoose.connection.on("error", (err) => {
      console.error("❌ MongoDB error:", err);
    });
    // Fires for runtime errors after the connection is established — like auth failures, network timeouts, or malformed queries at the driver level. Different from the catch block which only handles the initial connection failure.
  } catch (error) {
    console.error(`❌ MongoDB connection failed: ${error.message}`);
    process.exit(1); // Stop the server – no DB means no app
  }
};

module.exports = connectDB;
