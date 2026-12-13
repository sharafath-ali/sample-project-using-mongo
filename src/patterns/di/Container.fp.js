// ============================================================
// 📁 src/patterns/di/Container.fp.js
// PATTERN: Dependency Injection (Functional Programming Style)
// ============================================================
//
// 🧠 WHAT IS DEPENDENCY INJECTION?
//   Pass dependencies into a unit from the outside instead of
//   creating them internally. This makes services easy to test
//   (pass mocks) and swap (e.g. SendGrid vs SMTP).
//
// 🔁 FP CONCEPTS USED:
//   - Currying / partial application: `createOrderService({ emailService, smsService })`
//   - Closure IoC container (`createContainer()`) managing singletons
//
// 🆚 CLASS vs FP:
//   Class: new OrderService(email, sms)
//   FP:    createOrderService({ emailService, smsService })
// ============================================================

// ── Pure Factory Services (no `class`, no `this`) ────────────
const createEmailService = () =>
  Object.freeze({
    name: "EmailService",
    send: (to, msg) => ({ sent: true, to, msg, via: "SMTP" }),
  });

const createSMSService = () =>
  Object.freeze({
    name: "SMSService",
    send: (to, msg) => ({ sent: true, to, msg, via: "Twilio" }),
  });

// Curried DI: pass dependencies once → get back the ready-to-use service
const createOrderService = ({ emailService, smsService }) =>
  Object.freeze({
    name: "OrderService",
    placeOrder: (order) => ({
      order,
      notifications: {
        email: emailService.send(order.email, `Order #${order.id} confirmed!`),
        sms: smsService.send(order.phone, `Order #${order.id} placed.`),
      },
    }),
  });

// ── Optional Functional IoC Container (closure, no `class`) ──
const createContainer = () => {
  const registry = new Map(); // name → { factory, singleton, instance }

  const register = (name, factory, { singleton = true } = {}) => {
    registry.set(name, { factory, singleton, instance: null });
    return api; // allow chaining
  };

  const resolve = (name) => {
    const entry = registry.get(name);
    if (!entry) throw new Error(`[FP DI Container] "${name}" is not registered.`);

    if (!entry.singleton) return entry.factory(api);

    if (!entry.instance) {
      entry.instance = entry.factory(api); // pass container so factory can resolve deps
    }
    return entry.instance;
  };

  const list = () => [...registry.keys()];

  const api = Object.freeze({ register, resolve, list });
  return api;
};

// ── Wire Up the Functional Container ─────────────────────────
const container = createContainer()
  .register("EmailService", () => createEmailService())
  .register("SMSService", () => createSMSService())
  .register("OrderService", (c) =>
    createOrderService({
      emailService: c.resolve("EmailService"),
      smsService: c.resolve("SMSService"),
    })
  );

module.exports = {
  container,
  createContainer,
  createEmailService,
  createSMSService,
  createOrderService,
};
