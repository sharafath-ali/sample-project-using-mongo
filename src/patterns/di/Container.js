// ============================================================
// 📁 src/patterns/di/Container.js
// PATTERN: Dependency Injection (DI)
// ============================================================
//
// 🧠 WHAT IS DEPENDENCY INJECTION?
//   "Don't create your dependencies inside a class — receive them
//    from outside. A DI Container manages all dependencies and
//    injects them where needed."
//
//   Without DI:  class UserService { constructor() { this.repo = new UserRepository(); } }
//                                                               ↑ hardcoded — untestable!
//
//   With DI:     class UserService { constructor(repo) { this.repo = repo; } }
//                                                        ↑ injected — easily swappable!
//
// 🔁 WHERE YOU USE IT WITHOUT KNOWING:
//   - Express middleware: app.use(errorHandler)   ← injecting middleware
//   - mongoose.connect() passed to controllers    ← connection injected via module
//   - Passport.js: passport.use(strategy)         ← strategy injected
//   - Jest mocking: jest.mock('./UserRepository') ← test injects a fake
//   - NestJS / InversifyJS                        ← full DI frameworks
//
// 🛠️ REAL-WORLD USE-CASE HERE:
//   A lightweight DI Container (IoC container).
//   Register services by name, then resolve them anywhere.
//   Shows constructor injection + the container registry.
// ============================================================

// ── IoC Container (Inversion of Control) ─────────────────────
class Container {
  constructor() {
    this._registry = new Map(); // name → { factory, singleton, instance }
  }

  /**
   * register(name, factory, options)
   *   factory: () => instance   OR   class constructor
   *   options.singleton: true (default) → created once and cached
   */
  register(name, factory, { singleton = true } = {}) {
    this._registry.set(name, { factory, singleton, instance: null });
    return this; // allow chaining
  }

  /**
   * resolve(name) → returns the instance
   * If singleton=true, returns the cached instance after first creation.
   */
  resolve(name) {
    const entry = this._registry.get(name);
    if (!entry) throw new Error(`[DI Container] "${name}" is not registered.`);

    if (entry.singleton) {
      if (!entry.instance) {
        entry.instance = typeof entry.factory === "function" && entry.factory.prototype
          ? new entry.factory()   // class constructor
          : entry.factory();      // factory function
      }
      return entry.instance;
    }

    // transient: new instance every time
    return typeof entry.factory === "function" && entry.factory.prototype
      ? new entry.factory()
      : entry.factory();
  }

  list() {
    return [...this._registry.keys()];
  }
}

// ── Example Services that get INJECTED ───────────────────────

class EmailService {
  constructor() { this.name = "EmailService"; }
  send(to, msg) { return { sent: true, to, msg, via: "SMTP" }; }
}

class SMSService {
  constructor() { this.name = "SMSService"; }
  send(to, msg) { return { sent: true, to, msg, via: "Twilio" }; }
}

// A service that DEPENDS on EmailService — receives it via constructor
class OrderService {
  constructor(emailService, smsService) {
    // Dependencies INJECTED — not created here!
    this.emailService = emailService;
    this.smsService   = smsService;
    this.name         = "OrderService";
  }

  placeOrder(order) {
    const emailResult = this.emailService.send(order.email, `Order #${order.id} confirmed!`);
    const smsResult   = this.smsService.send(order.phone,  `Order #${order.id} placed.`);
    return { order, notifications: { email: emailResult, sms: smsResult } };
  }
}

// ── Build the Container (wire everything up) ─────────────────
const container = new Container();

container
  .register("EmailService", EmailService, { singleton: true })
  .register("SMSService",   SMSService,   { singleton: true })
  .register("OrderService", () => {
    // Manually resolve dependencies and inject them
    const email = container.resolve("EmailService");
    const sms   = container.resolve("SMSService");
    return new OrderService(email, sms);
  }, { singleton: true });

module.exports = { container, Container, EmailService, SMSService, OrderService };
