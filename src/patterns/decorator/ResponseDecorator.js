// ============================================================
// 📁 src/patterns/decorator/ResponseDecorator.js
// PATTERN: Decorator
// ============================================================
//
// 🧠 WHAT IS DECORATOR?
//   "Attach additional responsibilities to an object DYNAMICALLY.
//    Decorators provide a flexible alternative to subclassing
//    for extending functionality."
//
//   You WRAP a function/object with another that adds behaviour
//   before/after, without modifying the original.
//
//   Think of it like gift wrapping:
//     original function  →  wrapped with logging  →  wrapped with timing  →  wrapped with caching
//     (still the same gift inside, but extra layers around it)
//
// 🔁 WHERE YOU USE IT WITHOUT KNOWING:
//   - Express middleware wraps req/res         ← decorator!
//   - Mongoose plugins: schema.plugin(fn)      ← adds methods to schema
//   - Winston transports: logger.add(transport)← adds output destinations
//   - @Injectable, @Controller in NestJS/TypeScript decorators
//   - HOC (Higher-Order Components) in React   ← wrapping components
//   - try/catch wrapper around async functions ← adds error-handling behaviour
//
// 🛠️ REAL-WORLD USE-CASE HERE:
//   Function decorators that wrap a base handler with:
//     1. withLogging    → logs before/after
//     2. withTiming     → measures execution time
//     3. withCaching    → caches result by key
//     4. withRetry      → retries on failure
//   They can be STACKED: withTiming(withCaching(withLogging(fn)))
// ============================================================

// ── Base function (the thing being decorated) ─────────────────
// Simulates fetching user data from a DB
async function fetchUserData(userId) {
  if (!userId) throw new Error("userId is required");
  if (userId === "fail") throw new Error("Simulated DB failure");

  // Simulate async DB call
  await new Promise((r) => setTimeout(r, 50));
  return { id: userId, name: "Shara Dev", email: "shara@example.com", role: "admin" };
}

// ── Decorator 1: withLogging ──────────────────────────────────
function withLogging(fn, label = fn.name) {
  return async function (...args) {
    console.log(`[LOG] ▶ Calling ${label} with args:`, args);
    const result = await fn(...args);
    console.log(`[LOG] ✅ ${label} returned:`, result);
    return result;
  };
}

// ── Decorator 2: withTiming ───────────────────────────────────
function withTiming(fn, label = fn.name) {
  return async function (...args) {
    const start  = Date.now();
    const result = await fn(...args);
    const ms     = Date.now() - start;
    result._timing = { fn: label, durationMs: ms };
    return result;
  };
}

// ── Decorator 3: withCaching ──────────────────────────────────
function withCaching(fn, ttlMs = 5000) {
  const cache = new Map(); // in-memory cache (use Redis in production)
  return async function (...args) {
    const key = JSON.stringify(args);
    if (cache.has(key)) {
      const { value, expiresAt } = cache.get(key);
      if (Date.now() < expiresAt) {
        value._cache = { hit: true, key };
        return value;
      }
      cache.delete(key);
    }
    const result = await fn(...args);
    cache.set(key, { value: { ...result }, expiresAt: Date.now() + ttlMs });
    result._cache = { hit: false, key, ttlMs };
    return result;
  };
}

// ── Decorator 4: withRetry ────────────────────────────────────
function withRetry(fn, maxRetries = 3, delayMs = 100) {
  return async function (...args) {
    let lastError;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const result = await fn(...args);
        result._retry = { succeeded: true, attempts: attempt };
        return result;
      } catch (err) {
        lastError = err;
        if (attempt < maxRetries) await new Promise((r) => setTimeout(r, delayMs * attempt));
      }
    }
    throw new Error(`Failed after ${maxRetries} retries. Last error: ${lastError.message}`);
  };
}

// ── Stack decorators (compose them) ──────────────────────────
// withTiming( withCaching( withLogging( fetchUserData ) ) )
const decoratedFetchUser = withTiming(
  withCaching(
    withLogging(fetchUserData, "fetchUserData"),
    10000 // cache for 10 seconds
  ),
  "fetchUserData"
);

module.exports = {
  fetchUserData,
  decoratedFetchUser,
  withLogging,
  withTiming,
  withCaching,
  withRetry,
};
