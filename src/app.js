// ============================================================
// 📁 src/app.js
// PURPOSE: Express application setup (middleware, routes)
// ============================================================

const express = require("express");
const errorHandler = require("./middleware/errorHandler");

const userRoutes    = require("./routes/userRoutes");
const postRoutes    = require("./routes/postRoutes");
const patternRoutes = require("./routes/patternRoutes");
const conceptRoutes = require("./routes/conceptRoutes");

const app = express();

// ── Built-in Middleware ─────────────────────────────────────
app.use(express.json()); // parse JSON request bodies
app.use(express.urlencoded({ extended: true })); // parse form data

// ── Routes ─────────────────────────────────────────────────
app.use("/api/users",    userRoutes);
app.use("/api/posts",    postRoutes);
app.use("/api/patterns", patternRoutes); // ← Design Pattern demos (new)
app.use("/api/concepts", conceptRoutes); // ← Level 1-4 Backend Concepts (new)

// ── Health Check ────────────────────────────────────────────
app.get("/", (req, res) => {
  res.json({
    message: "🚀 Mongoose MVC API is running!",
    version: "1.0.0",
    endpoints: {
      users: "/api/users",
      posts: "/api/posts",
    },
  });
});

// ── 404 Handler ─────────────────────────────────────────────
app.use((req, res, next) => {
  const error = new Error(`Route ${req.originalUrl} not found`);
  error.statusCode = 404;
  next(error);
});

// ── Global Error Handler (must be LAST middleware) ──────────
app.use(errorHandler);

module.exports = app;
