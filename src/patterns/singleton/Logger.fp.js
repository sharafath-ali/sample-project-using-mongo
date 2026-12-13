// ============================================================
// 📁 src/patterns/singleton/Logger.fp.js
// PATTERN: Singleton (Functional Programming Style)
// ============================================================
//
// 🧠 WHAT IS SINGLETON?
//   Only ONE shared instance exists across the entire application.
//   In Node.js, a module-scoped closure created once and exported
//   is automatically a Singleton because Node caches `require()`.
//
// 🔁 FP CONCEPTS USED:
//   - Closure: private state (`logs`, `createdAt`, `instanceId`) lives
//     inside `createLogger()`, so external code cannot mutate it directly.
//   - Immutability on read: `[...logs]` returns a shallow copy.
//
// 🆚 CLASS vs FP:
//   Class: Logger.getInstance().info("hi")
//   FP:    logger.info("hi")
// ============================================================

const createLogger = () => {
  // Private state trapped inside closure — no external code can do `logger.logs = []`
  let logs = [];
  const createdAt = new Date().toISOString();
  const instanceId = Math.random().toString(36).slice(2, 8);

  const log = (level, message, meta = {}) => {
    const entry = Object.freeze({
      id: logs.length + 1,
      level,
      message,
      meta,
      timestamp: new Date().toISOString(),
    });
    // Immutable update instead of logs.push()
    logs = [...logs, entry];
    return entry;
  };

  // Partial application helpers for each log level
  const info  = (message, meta) => log("INFO",  message, meta);
  const warn  = (message, meta) => log("WARN",  message, meta);
  const error = (message, meta) => log("ERROR", message, meta);

  const getLogs = (level) =>
    level
      ? logs.filter((entry) => entry.level === level.toUpperCase())
      : [...logs]; // return copy so callers can't mutate internal array

  const clear = () => {
    logs = [];
    return { cleared: true };
  };

  return Object.freeze({
    instanceId,
    createdAt,
    log,
    info,
    warn,
    error,
    getLogs,
    clear,
  });
};

// Module-level execution + Node's require cache = Singleton instance
const logger = createLogger();

module.exports = { logger, createLogger };
