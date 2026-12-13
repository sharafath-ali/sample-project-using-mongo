// ============================================================
// 📁 src/patterns/observer/EventBus.fp.js
// PATTERN: Observer / Pub-Sub (Functional Programming Style)
// ============================================================
//
// 🧠 WHAT IS OBSERVER?
//   A publisher emits an event, and all subscribed listeners react
//   independently without the publisher knowing about them.
//   `on()` also returns an `unsubscribe()` cleanup function.
//
// 🔁 FP CONCEPTS USED:
//   - Closure for encapsulated listeners & event history
//   - `Promise.all` to run independent subscribers concurrently
//
// 🆚 CLASS vs FP:
//   Class: const bus = new EventBus(); bus.off("evt", "ListenerName");
//   FP:    const unsub = bus.on("evt", "ListenerName", fn); unsub();
// ============================================================

const createEventBus = () => {
  let listeners = {}; // { [event]: Array<{ name, fn }> }
  let history = [];

  const on = (event, listenerName, fn) => {
    const existing = listeners[event] || [];
    listeners = {
      ...listeners,
      [event]: [...existing, { name: listenerName, fn }],
    };
    // Return an unsubscribe function directly (clean FP idiom!)
    return () => off(event, listenerName);
  };

  const off = (event, listenerName) => {
    if (!listeners[event]) return;
    listeners = {
      ...listeners,
      [event]: listeners[event].filter((l) => l.name !== listenerName),
    };
  };

  const emit = async (event, payload) => {
    const handlers = listeners[event] || [];

    // Run independent subscribers concurrently with Promise.all
    const results = await Promise.all(
      handlers.map(async ({ name, fn }) => {
        try {
          const result = await fn(payload);
          return { name, status: "handled", result };
        } catch (err) {
          return { name, status: "error", error: err.message };
        }
      })
    );

    const entry = Object.freeze({
      event,
      payload,
      firedAt: new Date().toISOString(),
      listeners: results,
    });

    history = [...history, entry];
    return entry;
  };

  const getHistory = (event) =>
    event ? history.filter((e) => e.event === event) : [...history];

  const listEvents = () =>
    Object.keys(listeners).map((event) => ({
      event,
      subscriberCount: listeners[event].length,
      subscribers: listeners[event].map((l) => l.name),
    }));

  return Object.freeze({ on, off, emit, getHistory, listEvents });
};

// ── Shared Functional EventBus Instance ──────────────────────
const userEventBus = createEventBus();

userEventBus.on("user:registered", "WelcomeEmailService", async (user) => ({
  sent: true,
  to: user.email,
  subject: "Welcome to our platform!",
}));

userEventBus.on("user:registered", "AnalyticsService", async (user) => ({
  tracked: true,
  event: "signup",
  userId: user.id,
  role: user.role,
}));

userEventBus.on("user:registered", "AuditLogService", async (user) => ({
  logged: true,
  action: "USER_REGISTERED",
  actor: user.email,
  at: new Date(),
}));

userEventBus.on("user:deleted", "CleanupService", async (user) => ({
  cleaned: true,
  deletedSessionsFor: user.id,
}));

userEventBus.on("user:deleted", "AuditLogService", async (user) => ({
  logged: true,
  action: "USER_DELETED",
  actor: user.email,
  at: new Date(),
}));

module.exports = { userEventBus, createEventBus };
