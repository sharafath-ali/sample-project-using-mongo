// ============================================================
// 📁 src/middleware/errorHandler.js
// PURPOSE: Global error handling middleware
// ============================================================
//
// In Express, a middleware with 4 parameters (err, req, res, next)
// is treated as an ERROR HANDLER. It catches any error passed
// via next(error) from any route or middleware.
// ============================================================

/**
 * Centralized error response format
 * All errors return: { success: false, message, errors?, stack? }
 */
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message    = err.message    || "Internal Server Error";
  let errors     = null;

  // ── Mongoose Validation Error ────────────────────────────
  // Triggered when schema validation fails (required, min, max…)
  if (err.name === "ValidationError") {
    statusCode = 400;
    message    = "Validation failed";
    errors     = Object.values(err.errors).map((e) => ({
      field:   e.path,
      message: e.message,
    }));
  }

  // ── Mongoose Duplicate Key Error ─────────────────────────
  // Triggered when unique constraint is violated (e.g., duplicate email)
  if (err.code === 11000) {
    statusCode = 409; // Conflict
    const field = Object.keys(err.keyValue)[0];
    message = `${field} already exists`;
  }

  // ── Mongoose Cast Error ──────────────────────────────────
  // Triggered when an invalid ObjectId is passed (e.g., "abc" instead of valid id)
  if (err.name === "CastError") {
    statusCode = 400;
    message    = `Invalid ${err.path}: ${err.value}`;
  }

  // ── JWT Errors (if using auth) ───────────────────────────
  if (err.name === "JsonWebTokenError") {
    statusCode = 401;
    message    = "Invalid token";
  }

  if (err.name === "TokenExpiredError") {
    statusCode = 401;
    message    = "Token expired";
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(errors && { errors }),
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
};

module.exports = errorHandler;
