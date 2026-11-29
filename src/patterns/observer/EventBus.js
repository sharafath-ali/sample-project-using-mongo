// ============================================================
// 📁 src/patterns/observer/EventEmitter.js
// PATTERN: Observer (Pub/Sub)
// ============================================================
//
// 🧠 WHAT IS OBSERVER?
//   "One object (Subject/Publisher) maintains a list of dependents
//    (Observers/Subscribers). When something happens, it notifies
//    ALL subscribers automatically — they don't need to poll."
//
//   Publisher: "Hey, user just registered!"
//   Observers: EmailService ✅  SMSService ✅  AnalyticsService ✅
//              (all react independently — publisher doesn't call them directly)
//
// 🔁 WHERE YOU USE IT WITHOUT KNOWING:
//   - Node.js EventEmitter (events module)    ← THE observer pattern!
//   - mongoose hooks: schema.post('save', fn) ← save event observer
//   - Express: req/res are EventEmitters
//   - socket.io: io.on('connection', fn)      ← client connect observer
//   - Redis pub/sub                           ← distributed observer
//   - DOM events: addEventListener            ← browser observer
//
// 🛠️ REAL-WORLD USE-CASE HERE:
//   UserEventBus: when a user registers, multiple independent
//   listeners fire (welcome email, analytics, audit log).
//   None of them know about each other!
// ============================================================

// ── Custom EventBus (like Node's EventEmitter, simplified) ───
class EventBus {
  constructor() {
    this._listeners = {}; // { eventName: [fn1, fn2, ...] }
    this._history   = []; // audit trail of all events fired
  }

  // Subscribe to an event
  on(event, listenerName, fn) {
    if (!this._listeners[event]) this._listeners[event] = [];
    this._listeners[event].push({ name: listenerName, fn });
    return this; // chainable
  }

  // Unsubscribe from an event
  off(event, listenerName) {
    if (!this._listeners[event]) return;
    this._listeners[event] = this._listeners[event].filter(
      (l) => l.name !== listenerName
    );
  }

  // Publish / emit an event — notify all subscribers
  async emit(event, payload) {
    const entry = {
      event,
      payload,
      firedAt:   new Date().toISOString(),
      listeners: [],
    };

    const handlers = this._listeners[event] || [];

    for (const { name, fn } of handlers) {
      try {
        const result = await fn(payload);
        entry.listeners.push({ name, status: "handled", result });
      } catch (err) {
        entry.listeners.push({ name, status: "error", error: err.message });
      }
    }

    this._history.push(entry);
    return entry;
  }

  getHistory(event) {
    if (event) return this._history.filter((e) => e.event === event);
    return this._history;
  }

  listEvents() {
    return Object.keys(this._listeners).map((event) => ({
      event,
      subscriberCount: this._listeners[event].length,
      subscribers: this._listeners[event].map((l) => l.name),
    }));
  }
}

// ── The Singleton EventBus (shared across the app) ───────────
const userEventBus = new EventBus();

// ── Register Observers/Listeners ─────────────────────────────
// These are independent — adding/removing one doesn't affect others!

userEventBus.on("user:registered", "WelcomeEmailService", async (user) => {
  // In real life: send via nodemailer
  return { sent: true, to: user.email, subject: "Welcome to our platform!" };
});

userEventBus.on("user:registered", "AnalyticsService", async (user) => {
  // In real life: track in Mixpanel / GA
  return { tracked: true, event: "signup", userId: user.id, role: user.role };
});

userEventBus.on("user:registered", "AuditLogService", async (user) => {
  return { logged: true, action: "USER_REGISTERED", actor: user.email, at: new Date() };
});

userEventBus.on("user:deleted", "CleanupService", async (user) => {
  return { cleaned: true, deletedSessionsFor: user.id };
});

userEventBus.on("user:deleted", "AuditLogService", async (user) => {
  return { logged: true, action: "USER_DELETED", actor: user.email, at: new Date() };
});

module.exports = { userEventBus, EventBus };
