# 🏗️ Backend Architectures — Real Production Examples

> These 3 architectures answer the same question: **"How do I organize my backend code so it doesn't become an unmanageable mess at scale?"**
> Each adds a stricter rule about **which layer can depend on which**.

---

## Table of Contents

| # | Architecture | Real Production Scenario |
|---|---|---|
| 1 | [Layered Architecture](#1-layered-architecture) | Standard Express REST API (your project's current structure!) |
| 2 | [Clean Architecture](#2-clean-architecture) | Razorpay / PhonePe payment core that works in Express, CLI, and worker queues |
| 3 | [Hexagonal Architecture](#3-hexagonal-architecture-ports--adapters) | Swiggy order system swapping MongoDB ↔ PostgreSQL and Stripe ↔ Razorpay without touching business rules |

---

## 1. Layered Architecture

### What is it?
> Organize code into **horizontal layers**. Each layer talks **only to the one directly below it**. Never skip layers.

```
┌─────────────────────────────────────────────┐
│  Presentation Layer    (Routes + Controller) │  ← Handles HTTP (req, res, status codes)
├─────────────────────────────────────────────┤
│  Business Logic Layer  (Service)             │  ← Rules, validation, calculations
├─────────────────────────────────────────────┤
│  Data Access Layer     (Repository)          │  ← Mongoose queries, DB operations
├─────────────────────────────────────────────┤
│  Database              (MongoDB)             │  ← Raw storage
└─────────────────────────────────────────────┘
```

### Real Production Scenario: Your Own Project
Your existing codebase **already follows Layered Architecture**:

```
src/
├── routes/         ← Presentation Layer
│   ├── userRoutes.js        (HTTP verbs + paths + middleware wiring)
│   └── postRoutes.js
├── controllers/    ← Presentation Layer (thin — delegates to service/repo)
│   ├── userController.js    (reads req.body/params → calls repo → sends res.json)
│   └── postController.js
├── repositories/   ← Data Access Layer
│   ├── BaseRepository.js    (generic CRUD: findAll, findById, create, etc.)
│   └── UserRepository.js    (User-specific: findByEmail, findByRole, getUserStats)
├── models/         ← Database Schema
│   ├── User.js              (Mongoose schema + validation)
│   └── Post.js
├── middleware/     ← Cross-cutting concerns
│   ├── validate.js          (Zod validation middleware)
│   └── errorHandler.js      (Global error handler)
└── validators/     ← Input validation schemas
    ├── userValidator.js
    └── postValidator.js
```

### The key rule
```
✅  Route → Controller → Repository → Model → MongoDB
❌  Route → Model (skipping the repository layer)
❌  Repository → res.json() (data layer should never know about HTTP)
```

### When Layered Architecture works well
* **80% of production REST APIs** — it's simple, well-understood, and teams can onboard juniors in days.
* CRUD apps, admin panels, internal tools, dashboards.

### When it falls short
* Business logic leaks into controllers (devs take shortcuts).
* Hard to reuse the same logic across Express API, CLI scripts, cron jobs, and message queue workers — because the Service layer often accidentally imports `req` / `res`.

---

## 2. Clean Architecture

### What is it?
> **The Dependency Rule:** Source code dependencies point **inward only**. Inner layers (business rules) know **nothing** about outer layers (Express, MongoDB, Redis, HTTP).

```
┌─────────────────────────────────────────────────────────────┐
│  Frameworks & Drivers  (Express, Mongoose, Redis, Stripe)   │  ← Outermost
├─────────────────────────────────────────────────────────────┤
│  Interface Adapters    (Controllers, Repos, API Gateways)   │
├─────────────────────────────────────────────────────────────┤
│  Application UseCases  (TransferMoney, PlaceOrder)          │
├─────────────────────────────────────────────────────────────┤
│  Entities / Domain     (BankAccount, Order, User rules)     │  ← Innermost (pure JS, zero imports)
└─────────────────────────────────────────────────────────────┘
```

### Real Production Scenario: Razorpay / PhonePe Payment Core
Razorpay's payment processing logic must work identically across:
* Express REST API (merchants calling `/v1/payments`)
* Internal admin CLI tool (support team issuing manual refunds)
* BullMQ background worker (retrying failed settlements at 3 AM)
* Kafka consumer (processing webhook callbacks from bank NPCI)

If `TransferMoneyUseCase` imported `express` or `req.body`, it couldn't run in a CLI script or Kafka consumer. Clean Architecture solves this.

### How it looks in practice

**Layer 1 (Innermost) — Entity: Pure business rules, zero imports**
```js
// src/domain/entities/BankAccount.js
// No require('express'), no require('mongoose') — just pure JS rules

class BankAccount {
  constructor({ id, holder, balance, currency = "INR" }) {
    this.id = id;
    this.holder = holder;
    this.balance = balance;
    this.currency = currency;
  }

  withdraw(amount) {
    if (amount <= 0) throw new Error("Amount must be positive");
    if (amount > this.balance) throw new Error("Insufficient balance");
    this.balance -= amount;
    return this.balance;
  }

  deposit(amount) {
    if (amount <= 0) throw new Error("Amount must be positive");
    this.balance += amount;
    return this.balance;
  }
}
```
This class works in Express, in a CLI, in a test, in a cron job — **because it imports nothing external**.

**Layer 2 — UseCase: Orchestrates entities + ports (still no Express/Mongoose)**
```js
// src/application/usecases/TransferMoney.js
// Depends ONLY on entities and abstract ports (interfaces)

class TransferMoneyUseCase {
  constructor(accountRepo, auditLogger) {       // ports injected, not imported!
    this.accountRepo = accountRepo;
    this.auditLogger = auditLogger;
  }

  async execute({ fromId, toId, amount }) {
    const sender   = await this.accountRepo.getById(fromId);
    const receiver = await this.accountRepo.getById(toId);

    sender.withdraw(amount);       // Entity handles business rule (balance check)
    receiver.deposit(amount);      // Entity handles business rule

    await this.accountRepo.save(sender);
    await this.accountRepo.save(receiver);
    await this.auditLogger.log("TRANSFER", { fromId, toId, amount });

    return { fromBalance: sender.balance, toBalance: receiver.balance };
  }
}
```
Notice: no `req`, no `res`, no `mongoose.findById()`. It calls `accountRepo.getById()` — which could be backed by MongoDB today and PostgreSQL tomorrow.

**Layer 3 — Adapter: Plugs real tools into the ports the UseCase needs**
```js
// src/infrastructure/MongoAccountRepo.js
const Account = require("../models/Account");   // Mongoose model

module.exports = {
  getById: async (id) => Account.findById(id).lean(),
  save: async (account) => Account.findByIdAndUpdate(account.id, account),
};
```

**Layer 4 — Framework: Express route just wires everything together**
```js
// src/routes/transferRoute.js
router.post("/transfer", async (req, res) => {
  const useCase = new TransferMoneyUseCase(mongoAccountRepo, winstonAuditLogger);
  const result = await useCase.execute(req.body);
  res.json(result);
});
```

### The payoff
* **Same UseCase runs everywhere:** Express API, BullMQ worker, CLI, Kafka consumer.
* **Easy to test:** Pass a fake `{ getById: () => mockAccount, save: () => {} }` — no need for a running MongoDB.
* **Swap infrastructure:** Replace MongoDB with PostgreSQL by writing one new adapter file. Business rules don't change.

---

## 3. Hexagonal Architecture (Ports & Adapters)

### What is it?
> The application core defines **Ports** (interfaces/contracts: "I need a way to save users" and "I need a way to charge payments"). External tools plug in via **Adapters** (the actual MongoDB code, the actual Stripe code).

This is very similar to Clean Architecture, but uses different terminology and focuses on the **shape of the boundary** (hexagonal border with pluggable adapters on each side).

```
                    ┌──── Inbound Adapters ────┐
                    │  Express REST Controller │
                    │  CLI Command             │
                    │  Kafka Consumer          │
                    │  GraphQL Resolver        │
                    └──────────┬───────────────┘
                               │ calls Inbound Port
                    ┌──────────▼───────────────┐
                    │                          │
                    │   APPLICATION CORE       │
                    │   (Domain + UseCases)    │
                    │                          │
                    └──────────┬───────────────┘
                               │ calls Outbound Port
                    ┌──────────▼───────────────┐
                    │  Outbound Adapters       │
                    │  MongoUserRepo           │
                    │  StripePaymentGateway    │
                    │  SendGridEmailSender     │
                    │  RedisSessionStore       │
                    └──────────────────────────┘
```

### Real Production Scenario: Swiggy Order System
Swiggy's `PlaceOrderUseCase` needs:
* **A way to check rider availability** → Port: `RiderPort.findNearby(lat, lng)`
* **A way to charge the customer** → Port: `PaymentPort.charge(userId, amount)`
* **A way to notify the restaurant** → Port: `RestaurantPort.sendOrder(restaurantId, items)`

The core doesn't know or care *how* these are implemented.

**Ports (what the core needs — just function signatures/interfaces):**
```js
// src/ports/PaymentPort.js  — This is a CONTRACT, not an implementation
// Any adapter that provides charge() and refund() satisfies this port

// charge(userId, amount) → { transactionId, status }
// refund(transactionId)  → { refundId, status }
```

**Adapter A (Stripe) — used in production today:**
```js
// src/adapters/StripePaymentAdapter.js
const stripe = require("stripe")(process.env.STRIPE_KEY);

module.exports = {
  charge: async (userId, amount) => {
    const intent = await stripe.paymentIntents.create({
      amount: amount * 100,       // Stripe uses paise
      currency: "inr",
      metadata: { userId },
    });
    return { transactionId: intent.id, status: intent.status };
  },
  refund: async (transactionId) => {
    const refund = await stripe.refunds.create({ payment_intent: transactionId });
    return { refundId: refund.id, status: refund.status };
  },
};
```

**Adapter B (Razorpay) — swap tomorrow, zero core changes:**
```js
// src/adapters/RazorpayPaymentAdapter.js
const Razorpay = require("razorpay");
const rzp = new Razorpay({ key_id: process.env.RZP_KEY, key_secret: process.env.RZP_SECRET });

module.exports = {
  charge: async (userId, amount) => {
    const order = await rzp.orders.create({
      amount: amount * 100,       // Razorpay also uses paise
      currency: "INR",
      notes: { userId },
    });
    return { transactionId: order.id, status: order.status };
  },
  refund: async (transactionId) => {
    const refund = await rzp.payments.refund(transactionId);
    return { refundId: refund.id, status: refund.status };
  },
};
```

**Core UseCase — doesn't know if it's Stripe or Razorpay or a test mock:**
```js
// src/core/PlaceOrderUseCase.js

class PlaceOrderUseCase {
  constructor(orderRepo, paymentPort, restaurantPort) {
    this.orderRepo = orderRepo;
    this.paymentPort = paymentPort;         // could be Stripe, Razorpay, or a mock
    this.restaurantPort = restaurantPort;   // could be HTTP, gRPC, or a mock
  }

  async execute({ userId, restaurantId, items, totalAmount }) {
    const order = await this.orderRepo.create({ userId, restaurantId, items, status: "PENDING" });

    const payment = await this.paymentPort.charge(userId, totalAmount);
    if (payment.status !== "succeeded" && payment.status !== "created") {
      await this.orderRepo.updateStatus(order.id, "PAYMENT_FAILED");
      throw new Error("Payment failed");
    }

    await this.restaurantPort.sendOrder(restaurantId, items);
    await this.orderRepo.updateStatus(order.id, "CONFIRMED");

    return { orderId: order.id, payment };
  }
}
```

**Wiring it up (at the application boundary):**
```js
// src/server.js — this is the ONLY place that picks which adapters to use

const paymentAdapter = process.env.PAYMENT_PROVIDER === "razorpay"
  ? require("./adapters/RazorpayPaymentAdapter")
  : require("./adapters/StripePaymentAdapter");

const placeOrder = new PlaceOrderUseCase(mongoOrderRepo, paymentAdapter, httpRestaurantAdapter);
```

### The payoff
* **Swap any external tool** (DB, payment gateway, email provider, SMS provider) by writing a new adapter file and changing one line in the wiring config.
* **Test the core with zero infrastructure** — inject fake adapters that return hardcoded data.
* **Multiple entry points** — the same `PlaceOrderUseCase` works from Express, GraphQL, a Kafka consumer, or a CLI.

---

## 🧠 Comparison: When to Use What

| Question | Layered | Clean | Hexagonal |
|---|---|---|---|
| **Team size** | 1–5 devs | 5–20 devs | 5–20 devs |
| **App complexity** | CRUD APIs, admin panels | Multi-entry (API + workers + CLI) | Multi-vendor (swap payment/DB/SMS) |
| **Dependency rule** | Layer calls only the one below | All deps point inward to Entities | Core defines Ports, externals plug Adapters |
| **Can business logic run without Express?** | ⚠️ Often leaks `req`/`res` | ✅ Always — UseCases are pure | ✅ Always — Core has zero imports |
| **Can you swap MongoDB for PostgreSQL?** | 😰 Major refactor | ✅ Write a new adapter | ✅ Write a new adapter |
| **Learning curve** | Low | Medium | Medium |
| **Boilerplate** | Low | Medium–High | Medium–High |
| **Used by** | Most Express/NestJS CRUD apps | Fintech, banking, healthcare | E-commerce platforms, multi-vendor SaaS |

### Honest advice
* **Start with Layered** for every new project. It's simple and works for 80% of backends.
* **Graduate to Clean / Hexagonal** when you find yourself:
  * Copy-pasting the same business logic into an Express route AND a cron job AND a Kafka consumer.
  * Dreading a database or payment provider migration because queries are scattered across 30 controller files.
  * Struggling to unit-test business rules without spinning up a real MongoDB.
