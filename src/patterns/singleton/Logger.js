// ============================================================
// 📁 src/patterns/singleton/Logger.js
// PATTERN: Singleton
// ============================================================
//
// 🧠 WHAT IS SINGLETON?
//   "Only ONE instance of this class will EVER exist."
//   Every time you call getInstance(), you get the SAME object.
//
// 🔁 WHERE YOU USE IT WITHOUT KNOWING:
//   - mongoose.connect() → Mongoose itself is a singleton
//   - require('./db') → Node.js module cache = singleton behaviour!
//   - Express app object → created once, shared everywhere
//   - Winston / Pino loggers → one logger for the whole app
//
// 🛠️ REAL-WORLD USE-CASE HERE:
//   Logger that keeps an in-memory log history.
//   No matter which file imports it, they all share the SAME logger.
// ============================================================

class Logger {
  constructor() {
    // This block only runs ONCE
    this.logs = [];
    this.createdAt = new Date().toISOString();
    this.instanceId = Math.random().toString(36).slice(2, 8); // unique ID to prove singleton
    console.log(`🔵 Logger instance created [id: ${this.instanceId}]`);
  }

  // ── The Gate Keeper ─────────────────────────────────────────
  static getInstance() {
    if (!Logger._instance) {
      Logger._instance = new Logger(); // ← constructed ONLY the first time
    }
    return Logger._instance; // ← always the same object after that
  }

  // ── Log Methods ─────────────────────────────────────────────
  log(level, message, meta = {}) {
    const entry = {
      id: this.logs.length + 1,
      level,
      message,
      meta,
      timestamp: new Date().toISOString(),
    };
    this.logs.push(entry);
    return entry;
  }

  info(message, meta)  { return this.log("INFO",    message, meta); }
  warn(message, meta)  { return this.log("WARN",    message, meta); }
  error(message, meta) { return this.log("ERROR",   message, meta); }

  getLogs(level) {
    if (level) return this.logs.filter((l) => l.level === level.toUpperCase());
    return this.logs;
  }

  clear() {
    this.logs = [];
    return { cleared: true };
  }
}

// Static property to hold the single instance
Logger._instance = null;

module.exports = Logger;
