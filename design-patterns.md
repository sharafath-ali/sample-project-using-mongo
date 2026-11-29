# 🎨 Design Patterns — Practical Guide

> All 10 patterns are implemented under `/api/patterns/...`
> Your existing `/api/users` and `/api/posts` routes are **untouched**.

---

## Table of Contents

| # | Pattern | Real-world backend use case |
|---|---------|-------------------|
| [1](#1--singleton) | 🔵 Singleton | Single MongoDB connection pool, Redis client, or shared Logger |
| [2](#2--factory) | 🟡 Factory | Creating Email / SMS / Push notifiers or DB drivers by config |
| [3](#3--strategy) | 🟢 Strategy | Swappable discount rules, shipping calculators, or auth strategies |
| [4](#4--adapter) | 🔴 Adapter | Wrapping Stripe & Razorpay SDKs behind one `.charge()` API |
| [5](#5--repository) | 🟣 Repository | Isolating Mongoose/SQL queries away from controllers |
| [6](#6--dependency-injection) | 🟠 Dependency Injection | Injecting mock repos in unit tests & swapping Dev/Prod services |
| [7](#7--middleware--chain-of-responsibility) | ⛓️ Middleware | Express `auth → rateLimit → validate → controller` pipeline |
| [8](#8--observer) | 👁️ Observer | Emitting `user:registered` so email, analytics, and audit run independently |
| [9](#9--decorator) | 🎁 Decorator | Wrapping API handlers with caching, timing, logging, and retry |
| [10](#10--cqrs) | ⚡ CQRS | Scaling 95% reads (Redis/Replicas) separately from 5% writes (Primary DB) |

---

## 1. 🔵 Singleton

### What is it?

> Only **one instance** of a class is ever created. Every caller gets the **same object**.


### Real-world backend use cases

- **Database Connection Pools (MongoDB / PostgreSQL):** Opening a new DB connection on every HTTP request would crash the server in seconds. A single shared pool is created once at startup and reused across all requests.
- **Redis / Cache Clients:** One shared client manages sockets, retries, and pub/sub across every route.
- **App-wide Logger & Config:** Winston/Pino loggers or loaded `.env` config are initialized once so every module writes to the same log stream and reads the same settings.

### The problem it solves

```js
// ❌ BAD — every file creates its own logger, logs are scattered
// fileA.js
const logger = new Logger(); // new instance
logger.log("User created");

// fileB.js
const logger = new Logger(); // different instance!
logger.getLogs(); // → [] empty! doesn't see fileA's logs
```

```js
// ✅ GOOD — Singleton, everyone shares the same logger
// fileA.js
const logger = Logger.getInstance();
logger.log("User created");

// fileB.js
const logger = Logger.getInstance(); // same object!
logger.getLogs(); // → ["User created"] ✅
```

### Where you already use it (without knowing!)

| In your code                              | Why it's Singleton                                          |
| ----------------------------------------- | ----------------------------------------------------------- |
| `require('./config/db')`                  | Node.js caches modules — same export every `require()` call |
| `mongoose` itself                         | One connection pool shared across the whole app             |
| `const app = express()`                   | Created once in `app.js`, used everywhere                   |
| `new UserRepository()` exported as module | Your own code! See `UserRepository.js` line 94              |

### Try it

```bash
# See that logger1 === logger2 (same instanceId)
GET http://localhost:3000/api/patterns/singleton/info

# Add a log from "File A"
POST http://localhost:3000/api/patterns/singleton/log
{ "level": "warn", "message": "Low disk space", "meta": { "disk": "85%" } }

# Read from "File B" — same instance sees it
GET http://localhost:3000/api/patterns/singleton/logs?level=warn
```

---

## 2. 🟡 Factory

### What is it?

> A factory function/class **creates the right object** based on a type. The caller never hardcodes `new SomeClass()`.


### Real-world backend use cases

- **Multi-channel Notifications:** A single `NotificationFactory.create(channel, payload)` routes to SendGrid (`email`), Twilio (`sms`), or Firebase FCM (`push`) without scattering `if/else` blocks in controllers.
- **File Storage Drivers:** Based on `.env` (`STORAGE=s3` vs `STORAGE=local`), a factory returns `S3Storage` or `LocalDiskStorage` with the same `.upload()` method.
- **Report / Document Exporters:** Export endpoint receives `?format=pdf|csv|xlsx` and a factory returns the matching generator class.

### The problem it solves

```js
// ❌ BAD — caller knows too much, switch-case scattered everywhere
function sendNotification(channel, payload) {
  if (channel === "email") {
    const n = new EmailNotification(payload); // hardcoded
    n.send();
  } else if (channel === "sms") {
    const n = new SMSNotification(payload); // hardcoded
    n.send();
  }
  // Add WhatsApp? Edit every file that does this ❌
}
```

```js
// ✅ GOOD — Factory handles all the routing, one place to edit
function sendNotification(channel, payload) {
  const notifier = NotificationFactory.create(channel, payload);
  notifier.send(); // caller is clean, doesn't know which class
}

// Add WhatsApp? Just add one case inside the factory ✅
```

### Where you already use it (without knowing!)

| In your code                           | Why it's Factory                            |
| -------------------------------------- | ------------------------------------------- |
| `express.Router()`                     | Returns a Router — you never `new Router()` |
| `mongoose.model('User', schema)`       | Creates a Model class for you               |
| `new Error('msg')` → `new TypeError()` | Error subclasses are factory-ish            |

### Try it

```bash
# Email channel → creates EmailNotification internally
POST http://localhost:3000/api/patterns/factory/notify
{ "channel": "email", "to": "shara@example.com", "subject": "Welcome!", "body": "Hello from factory" }

# SMS channel → creates SMSNotification internally (same endpoint, different class!)
POST http://localhost:3000/api/patterns/factory/notify
{ "channel": "sms", "phone": "+919999999999", "body": "Your OTP is 4521" }

# Push notification → creates PushNotification internally
POST http://localhost:3000/api/patterns/factory/notify
{ "channel": "push", "deviceToken": "device_abc123", "title": "New Message", "body": "Shara sent you a message" }
```

---

## 3. 🟢 Strategy

### What is it?

> Same **input**, same **output shape**. Only the internal **algorithm** (strategy) swaps. _(In Out Same Ayirikum — only the middle changes!)_


### Real-world backend use cases

- **E-commerce Discounts & Pricing:** Checkout takes `{ cartTotal, userTier, coupon }` and returns `{ finalPrice }` — swapping `FlatDiscountStrategy`, `PercentageStrategy`, or `VIPMemberStrategy` without touching checkout code.
- **Shipping Cost Calculators:** Same `{ weight, distance }` input, swappable rules for `StandardShipping`, `ExpressShipping`, or `SameDayDelivery`.
- **Authentication (`Passport.js`):** Login flow accepts `req` and returns `{ user, token }` — you swap `LocalStrategy`, `GoogleOAuthStrategy`, or `JWTStrategy`.
- **API Rate Limiting:** Same `{ ip, userId }` input, `{ allowed: boolean }` output — swap `FixedWindowStrategy`, `SlidingWindowStrategy`, or `TokenBucketStrategy`.

### The problem it solves

```js
// ❌ BAD — sorting logic mixed into the controller, hard to extend
function getProducts(sortBy) {
  if (sortBy === "name")
    return products.sort((a, b) => a.name.localeCompare(b.name));
  if (sortBy === "price") return products.sort((a, b) => a.price - b.price);
  if (sortBy === "date")
    return products.sort((a, b) => new Date(b.date) - new Date(a.date));
  // Add new sort? Edit this function ❌
}
```

```js
// ✅ GOOD — strategies are separate classes, sorter just calls .sort()
const sorter = new DataSorter(getStrategy("score")); // inject strategy
sorter.sort(items); // sorter doesn't know HOW — strategy knows

// Swap at runtime!
sorter.setStrategy(getStrategy("name"));
sorter.sort(items); // same call, different algorithm ✅
```

### Where you already use it (without knowing!)

| In your code                             | Why it's Strategy                             |
| ---------------------------------------- | --------------------------------------------- |
| `array.sort((a, b) => a.name - b.name)`  | The comparator **is** the strategy you inject |
| `passport.use(new LocalStrategy(...))`   | You swap auth strategies (Local, Google, JWT) |
| `mongoose.query.sort({ createdAt: -1 })` | Sort algorithm is passed in                   |

### Try it — same body, change only `strategy`

```bash
# Sort by name A→Z
POST http://localhost:3000/api/patterns/strategy/sort
{
  "strategy": "name",
  "items": [
    { "name": "MacBook Pro",    "score": 92, "createdAt": "2024-01-15" },
    { "name": "AirPods",        "score": 78, "createdAt": "2024-03-20" },
    { "name": "iPhone 15",      "score": 95, "createdAt": "2024-02-01" },
    { "name": "Apple Watch",    "score": 85, "createdAt": "2023-12-10" }
  ]
}

# Same body, switch to "score" — completely different order!
{ "strategy": "score", "items": [ ...same... ] }

# Same body, switch to "date" — newest first
{ "strategy": "date", "items": [ ...same... ] }
```

---

## 4. 🔴 Adapter

### What is it?

> Two classes with **incompatible interfaces** are bridged by an Adapter. Your app talks to **one unified interface** regardless of what's underneath.


### Real-world backend use cases

- **Payment Gateways (Stripe vs Razorpay):** Stripe uses `createPaymentIntent(cents)` while Razorpay uses `orders.create({ amount: paise })`. Adapters wrap both behind one `.charge()` and `.refund()` interface — works for `POST` (charging) and `GET` (normalizing payment status).
- **Normalizing 3rd-Party APIs (`GET`):** Weather, maps, or flight APIs return completely different JSON schemas. An adapter converts any provider's response into one consistent shape for your frontend.
- **SMS / Email Provider Migration:** Switching from Twilio to AWS SNS or SendGrid to Resend only requires writing a new adapter — zero controller changes.

### The problem it solves

```js
// ❌ BAD — your code knows Stripe's internals AND Razorpay's internals
if (provider === "stripe") {
  stripe.createPaymentIntent(amount * 100, "inr", description); // amount in paise!
} else if (provider === "razorpay") {
  razorpay.orders.create({
    amount: amount * 100,
    currency: "INR",
    notes: { description },
  });
}
// Switch providers? Rewrite everywhere ❌
```

```js
// ✅ GOOD — Adapter gives both providers the same interface
const adapter = getPaymentAdapter(provider); // 'stripe' or 'razorpay'
adapter.charge({ amount: 500, currency: "INR", description: "Order #42" });
// Same line of code works for BOTH providers ✅
// Switch providers? Change ONE line (the provider name) ✅
```

### Where you already use it (without knowing!)

| In your code      | Why it's Adapter                                               |
| ----------------- | -------------------------------------------------------------- |
| `mongoose`        | Wraps raw MongoDB Node.js driver with a schema-aware API       |
| `axios`           | Adapts `XMLHttpRequest`/Node's `http` into a clean promise API |
| `Zod` / `Joi`     | Adapts raw JS `{}` objects into typed validated shapes         |
| `express.Request` | Adapts Node's `IncomingMessage` with `req.body`, `req.params`  |

### Try it — same body, swap provider

```bash
# Stripe — internally calls stripe.createPaymentIntent(50000, 'INR', desc)
POST http://localhost:3000/api/patterns/adapter/pay
{ "provider": "stripe", "amount": 500, "currency": "INR", "description": "Order #42" }

# Razorpay — internally calls razorpay.orders_create({ amount: 50000, ... })
# EXACT same body structure, completely different SDK under the hood!
POST http://localhost:3000/api/patterns/adapter/pay
{ "provider": "razorpay", "amount": 500, "currency": "INR", "description": "Order #42" }

# Refund — same unified interface
POST http://localhost:3000/api/patterns/adapter/refund
{ "provider": "stripe", "transactionId": "pi_stripe_1234567890" }
```

---

## 5. 🟣 Repository

### What is it?

> A layer between your **business logic** and the **database**. Controllers ask the Repository for data — they never query the DB directly.


### Real-world backend use cases

- **Centralizing Complex Queries:** Queries like `findByEmailWithPassword()`, `findLowStock()`, or MongoDB aggregation pipelines live in one place instead of being copy-pasted across controllers.
- **Database / ORM Migration:** If you move from Mongoose (MongoDB) to Prisma (PostgreSQL), controllers still call `userRepo.findById(id)` — only the repository internals change.
- **Clean Unit Testing:** Services/controllers can be tested with an in-memory mock repository without spinning up a real MongoDB instance.

### The problem it solves

```js
// ❌ BAD — Mongoose query scattered inside the controller
exports.getUser = async (req, res) => {
  const user = await User.findById(req.params.id)
    .select("-password")
    .populate("posts");
  // Now this exact query is copy-pasted in 5 controllers ❌
  // Switch to PostgreSQL? Edit all 5 ❌
};
```

```js
// ✅ GOOD — query lives in one place, controller knows nothing
exports.getUser = async (req, res) => {
  const user = await userRepo.findById(req.params.id); // clean!
  // Switch DB? Only change userRepo.findById() ✅
};
```

> [!NOTE]
> **This project already uses Repository!** Look at your own files:
> `src/repositories/BaseRepository.js` — generic CRUD for any model
> `src/repositories/UserRepository.js` — User-specific queries

### Where you already use it (without knowing!)

| Library     | How it uses Repository                                |
| ----------- | ----------------------------------------------------- |
| `TypeORM`   | `userRepository.find({ where: { role: 'admin' } })`   |
| `Prisma`    | `prisma.user.findMany({ where: { isActive: true } })` |
| `Sequelize` | `User.findAll({ where: { role: 'admin' } })`          |

### Try it

```bash
# List all products
GET http://localhost:3000/api/patterns/repository/products

# Filter by category (domain-specific query — not generic CRUD)
GET http://localhost:3000/api/patterns/repository/products?category=electronics

# Find cheap products under ₹5000
GET http://localhost:3000/api/patterns/repository/products?maxPrice=5000

# Low stock alert (another domain query)
GET http://localhost:3000/api/patterns/repository/products/low-stock?threshold=30

# Create a product — controller calls repo.create(), not new Product()
POST http://localhost:3000/api/patterns/repository/products
{ "name": "Samsung Galaxy S24", "category": "electronics", "price": 75000, "stock": 15 }

# Update (partial — only fields you send change)
PUT http://localhost:3000/api/patterns/repository/products/1
{ "price": 110000, "stock": 8 }
```

---

## 6. 🟠 Dependency Injection

### What is it?

> Don't create dependencies **inside** a class. **Receive** them from outside. A DI Container wires everything together at startup.

### Real-world backend use cases

- **Unit Testing Without Real DB / Emails / Payments:** Inject a fake `mockEmail` or `mockRepo` into `new OrderService(mockEmail, mockRepo)` so tests run offline in milliseconds without sending real emails.
- **Environment-based Service Swapping (Dev vs Prod):** Register `LocalStorage` in development and `S3Storage` in production in one container file — services resolving `"StorageService"` automatically get the right one.
- **Managing Complex Dependency Trees:** Frameworks like **NestJS**, **Awilix**, and **Spring Boot** wire 20+ interconnected services and control singleton vs per-request lifecycles automatically.

### The problem it solves

```js
// ❌ BAD — OrderService creates its own dependencies (hardcoded, untestable)
class OrderService {
  constructor() {
    this.emailService = new EmailService(); // hardcoded!
    this.smsService = new SMSService(); // hardcoded!
    // To test OrderService, you must have real Email/SMS sending ❌
    // Switch to Mailgun? Edit OrderService ❌
  }
}
```

```js
// ✅ GOOD — dependencies are injected (swappable, testable)
class OrderService {
  constructor(emailService, smsService) {  // received from outside!
    this.emailService = emailService;
    this.smsService   = smsService;
  }
}

// In tests: inject a fake/mock
const orderService = new OrderService(mockEmail, mockSMS);  ✅
// In production: inject real services via Container
const orderService = container.resolve('OrderService');  ✅
```

### Where you already use it (without knowing!)

| In your code                    | Why it's DI                                              |
| ------------------------------- | -------------------------------------------------------- |
| `app.use(errorHandler)`         | You inject the error handler middleware into Express     |
| `validate(zodSchema)` on routes | The schema is injected into the middleware               |
| `jest.mock('./UserRepository')` | Tests inject a fake repo — that IS dependency injection! |

### Try it

```bash
# See the IoC container's registered services
GET http://localhost:3000/api/patterns/di/info

# Place an order — container injects EmailService + SMSService into OrderService
POST http://localhost:3000/api/patterns/di/order
{
  "item": "MacBook Pro 14\"",
  "email": "shara@example.com",
  "phone": "+919876543210"
}
```

---

## 7. ⛓️ Middleware / Chain of Responsibility

### What is it?

> A **chain of handlers**. Each handles part of the request and calls `next()` to pass forward — or throws to **stop the chain early**.

### Real-world backend use cases

- **Express HTTP Request Pipeline:** Every API request passes through `cors → helmet → rateLimiter → auth → validate(zodSchema) → controller → errorHandler`. Any step can stop the chain early (e.g. `401 Unauthorized` or `400 Validation Error`).
- **Order / Webhook Processing:** Validate signature → parse payload → check idempotency → save to DB → send receipt.
- **Axios Interceptors:** Automatically attach JWT auth headers on outgoing requests and refresh expired tokens on `401` responses.

### The problem it solves

```js
// ❌ BAD — one giant function doing everything
async function processOrder(order) {
  // validate... then enrich... then log... then finalize — all mixed together
  // Hard to add a new step, hard to test each step, hard to reorder ❌
}
```

```js
// ✅ GOOD — pipeline: each step is a small focused function
const pipeline = new Pipeline()
  .use("ValidateOrder", validateOrder) // throws if invalid → chain stops
  .use("EnrichOrder", enrichOrder) // adds tax, total, orderId
  .use("LogOrder", logOrder) // audit trail
  .use("FinalizeOrder", finalizeOrder); // confirm

await pipeline.run({ order });
// Add a new step? Just .use('NewStep', fn) anywhere in the chain ✅
```

### Where you already use it (without knowing!)

| In your code                       | Why it's Middleware                            |
| ---------------------------------- | ---------------------------------------------- |
| `app.use(express.json())`          | JSON parser middleware                         |
| `app.use(validate(schema))`        | Validation middleware stops the chain on error |
| `mongoose.pre('save', fn)`         | Pre-save hook = middleware before DB write     |
| Axios `interceptors.request.use()` | Request pipeline                               |

### Try it

```bash
# Full happy path — flows through all 4 steps, see tax + total added
POST http://localhost:3000/api/patterns/middleware/process-order
{ "item": "iPhone 15 Pro", "amount": 134900 }

# Chain stops at step 1 (ValidateOrder) — 'item' is missing
POST http://localhost:3000/api/patterns/middleware/process-order
{ "amount": 134900 }

# Chain stops at step 1 — amount is 0 (invalid)
POST http://localhost:3000/api/patterns/middleware/process-order
{ "item": "Free Item", "amount": 0 }
```

**Response shows exactly where the chain stopped and which steps ran ✅**

---

## 8. 👁️ Observer (Pub/Sub)

### What is it?

> A **publisher** fires an event. All **subscribers** react independently. Publisher doesn't know who's listening — it just shouts.


### Real-world backend use cases

- **Decoupling Side Effects After User Signup / Order Paid:** When `user:registered` or `order:paid` fires, `WelcomeEmailService`, `InvoicePDFService`, `AnalyticsService`, and `AuditLogService` all react independently without bloating the core controller.
- **Real-time WebSockets (`socket.io`) & Redis Pub/Sub:** Broadcast live notifications, chat messages, or dashboard updates to multiple connected servers/clients.
- **Mongoose Lifecycle Hooks:** `schema.post('save', fn)` automatically invalidates caches or syncs search indexes whenever a document is saved.

### The problem it solves

```js
// ❌ BAD — UserService knows about every side effect
async function registerUser(data) {
  const user = await userRepo.create(data);
  await emailService.sendWelcome(user); // tightly coupled!
  await analytics.track("signup", user); // tightly coupled!
  await auditLog.write("USER_CREATED"); // tightly coupled!
  // Add Slack notification? Edit this function ❌
}
```

```js
// ✅ GOOD — just emit an event, let subscribers handle their own job
async function registerUser(data) {
  const user = await userRepo.create(data);
  await eventBus.emit("user:registered", user); // that's it!
  // Add Slack? Register a new subscriber, don't touch this function ✅
}

// Each subscriber is independent
eventBus.on("user:registered", "WelcomeEmail", (user) =>
  emailService.sendWelcome(user),
);
eventBus.on("user:registered", "Analytics", (user) => analytics.track(user));
eventBus.on("user:registered", "AuditLog", (user) => auditLog.write(user));
```

### Where you already use it (without knowing!)

| In your code                             | Why it's Observer                           |
| ---------------------------------------- | ------------------------------------------- |
| `mongoose.schema.post('save', fn)`       | Save event — hook fires for all subscribers |
| `socket.io: io.on('connection', fn)`     | Client connect event — multiple handlers    |
| Node's `process.on('uncaughtException')` | Error event with listeners                  |
| `req.on('data', chunk => ...)`           | Stream data event                           |

### Try it

```bash
# See all subscribers and what events they listen to
GET http://localhost:3000/api/patterns/observer/info

# Emit 'user:registered' — watch 3 subscribers fire independently
POST http://localhost:3000/api/patterns/observer/emit
{
  "event": "user:registered",
  "id": "u_123",
  "name": "Shara",
  "email": "shara@example.com",
  "role": "admin"
}

# Emit 'user:deleted' — different subscribers fire (Cleanup + Audit)
POST http://localhost:3000/api/patterns/observer/emit
{ "event": "user:deleted", "id": "u_123", "email": "shara@example.com" }

# See full history of all events fired this session
GET http://localhost:3000/api/patterns/observer/history
GET http://localhost:3000/api/patterns/observer/history?event=user:registered
```

---

## 9. 🎁 Decorator

### What is it?

> **Wrap** a function with additional behaviour **without modifying it**. Stack multiple decorators like layers.


### Real-world backend use cases

- **Adding Cross-Cutting Concerns Without Touching Business Logic:** Wrap any service/handler with `withCaching` (Redis/memory TTL), `withTiming` (performance metrics), `withLogging`, or `withRetry` (exponential backoff for flaky 3rd-party APIs).
- **Error Handling Wrappers (`asyncHandler`):** Wrap Express async route handlers so thrown errors automatically forward to `next(err)` without repeating `try/catch` in every controller.
- **NestJS / TypeScript Route Decorators:** `@UseGuards(AuthGuard)`, `@UseInterceptors(CacheInterceptor)` attach auth and caching layers dynamically.

### The problem it solves

```js
// ❌ BAD — logging, caching, timing baked into the function
async function fetchUser(id) {
  console.log("Fetching..."); // logging mixed in
  const cached = cache.get(id); // caching mixed in
  if (cached) return cached;
  const start = Date.now(); // timing mixed in
  const user = await db.find(id);
  console.log("Done in", Date.now() - start, "ms");
  cache.set(id, user);
  return user;
  // Remove logging for prod? Rewrite the function ❌
}
```

```js
// ✅ GOOD — behaviours are separate, composable decorators
async function fetchUser(id) {
  return db.find(id); // clean — just the core logic
}

// Stack decorators — each adds ONE behaviour
const enhancedFetch = withTiming(withCaching(withLogging(fetchUser)));
// fetchUser is UNCHANGED. Decorators are reusable on any function ✅
```

### Where you already use it (without knowing!)

| In your code                                             | Why it's Decorator                            |
| -------------------------------------------------------- | --------------------------------------------- |
| `app.use(express.json())`                                | Decorates `req` with `.body` parsed from JSON |
| `mongoose.schema.plugin(fn)`                             | Adds methods/hooks to every schema            |
| `async (req, res) => { try {...} catch(e) { next(e) } }` | try/catch wrapper = error decorator           |
| NestJS `@UseGuards(AuthGuard)`                           | TypeScript decorator on route handler         |

### Try it

```bash
# Plain — no decorators, bare function
GET http://localhost:3000/api/patterns/decorator/fetch?userId=u_123&demo=plain

# All decorators stacked — look for _timing, _cache in the response
GET http://localhost:3000/api/patterns/decorator/fetch?userId=u_123&demo=all

# Call AGAIN with the same userId — _cache.hit becomes true!
GET http://localhost:3000/api/patterns/decorator/fetch?userId=u_123&demo=all

# Test retry decorator — 'fail' triggers an error, watch it retry 3 times
GET http://localhost:3000/api/patterns/decorator/fetch?userId=fail&demo=retry
```

---

## 10. ⚡ CQRS

### What is it?

> **C**ommand **Q**uery **R**esponsibility **S**egregation — write operations (Commands) and read operations (Queries) go through **completely separate handlers**.


### Real-world backend use cases


1. **Scale Reads & Writes Independently (95% Reads vs 5% Writes):** In apps like Amazon, Instagram, or Zomato, millions of users read (`GET` feeds/products) while far fewer write (`POST` orders). Queries hit **Redis cache**, **Elasticsearch**, or **MongoDB Read Replicas**, while Commands hit the **Primary DB** with strict transactions.
2. **Avoid Slow Joins on Read (Denormalized Read Model):** The write model stores normalized data (`{ userId, productIds[], couponId }`), while the read model stores a pre-joined snapshot (`{ orderId, customerName, productNames[], finalPrice }`) — zero `$lookup`/JOINs when loading dashboards.
3. **Different Security, Validation & Queuing Rules:** Commands go through strict validation, permission checks, or message queues (RabbitMQ / BullMQ / Kafka); Queries skip that overhead for speed.
4. **Built-in Audit Trail (Finance / Healthcare / Admin):** Every write is an explicit command (`CREATE_USER`, `UPDATE_USER`, `DELETE_USER`), making it easy to log who ran what and when.

> **Honest industry note:** For normal CRUD apps, full CQRS is overkill — a standard Repository + Service is cleaner. Reach for CQRS in high-traffic systems, heavy-join dashboards, or event-sourced microservices.

### The problem it solves

```js
// ❌ BAD — one UserService does both reads AND writes, gets bloated
class UserService {
  getUser(id) { ... }         // read: needs fast, cacheable
  listUsers(filter) { ... }   // read: needs pagination, projections
  createUser(data) { ... }    // write: needs validation, events
  updateUser(id, data) { ... }// write: needs auth, audit
  deleteUser(id) { ... }      // write: needs cascade
  // 1000-line service mixing read/write concerns ❌
}
```

```js
// ✅ GOOD — separate buses, each optimised for its job
// WRITE: goes through CommandBus → validation → handler → event emit
await commandBus.execute({ type: "CREATE_USER", payload: data });

// READ: goes through QueryBus → read-optimised model → response
const user = await queryBus.execute({ type: "GET_USER", payload: { id } });
```

### Where you already use it (without knowing!)

| In your code                         | Why it's CQRS                                  |
| ------------------------------------ | ---------------------------------------------- |
| REST: `GET /users` vs `POST /users`  | GET = Query, POST = Command                    |
| Redux: Selectors vs Actions/Reducers | Selectors = Query side, Actions = Command side |
| Mongoose: `.find()` vs `.save()`     | Different optimised paths                      |

### Try it — step by step

**Step 1: Create users (Commands)**

```bash
POST http://localhost:3000/api/patterns/cqrs/users
{ "name": "Shara",   "email": "shara@example.com",   "role": "admin" }

POST http://localhost:3000/api/patterns/cqrs/users
{ "name": "Kumar",   "email": "kumar@example.com",    "role": "user" }

POST http://localhost:3000/api/patterns/cqrs/users
{ "name": "Priya",   "email": "priya@example.com",    "role": "user" }
```

**Step 2: Read via Query side**

```bash
# List all users (Query bus — hits read model)
GET http://localhost:3000/api/patterns/cqrs/users

# Filter by role
GET http://localhost:3000/api/patterns/cqrs/users?role=admin

# Get specific user
GET http://localhost:3000/api/patterns/cqrs/users/1
```

**Step 3: Update & Delete (Commands)**

```bash
PUT http://localhost:3000/api/patterns/cqrs/users/2
{ "name": "Kumar Raja", "role": "moderator" }

DELETE http://localhost:3000/api/patterns/cqrs/users/3
```

**Step 4: See the audit trail**

```bash
# Every command is logged — foundation of Event Sourcing
GET http://localhost:3000/api/patterns/cqrs/command-log
```

---

## 🧠 Cheat Sheet

| #   | Pattern           | One-liner                       | Spot it when you see...                                  |
| --- | ----------------- | ------------------------------- | -------------------------------------------------------- |
| 1   | 🔵 **Singleton**  | One instance forever            | `getInstance()`, module-level `let _instance`            |
| 2   | 🟡 **Factory**    | switch-case creates objects     | `create(type)`, `switch(type) { case ... return new X }` |
| 3   | 🟢 **Strategy**   | Same in/out, swap algorithm     | `setStrategy()`, comparator function passed in           |
| 4   | 🔴 **Adapter**    | Bridge incompatible interfaces  | Wrapper class that translates method names               |
| 5   | 🟣 **Repository** | Controller never touches DB     | `userRepo.findByEmail()` instead of `User.findOne()`     |
| 6   | 🟠 **DI**         | Receive deps, don't create them | Constructor params, `container.resolve()`                |
| 7   | ⛓️ **Middleware** | Chain with next()               | `app.use()`, `fn(req, res, next)`, `pipeline.use()`      |
| 8   | 👁️ **Observer**   | Emit → subscribers react        | `eventBus.on()`, `eventBus.emit()`, `EventEmitter`       |
| 9   | 🎁 **Decorator**  | Wrap without modifying          | `withLogging(fn)`, `withCaching(fn)`, HOC                |
| 10  | ⚡ **CQRS**       | Separate read/write paths       | CommandBus, QueryBus, `GET` vs `POST/PUT/DELETE`         |

---

## Suggested Learning Order

```
Singleton → Factory → Adapter       (Creational — how objects are made)
     ↓
Strategy → Decorator                 (Behavioural — how algorithms work)
     ↓
Repository → DI → Middleware         (Structural — how code is organised)
     ↓
Observer → CQRS                      (Architectural — how systems communicate)
```

> **Start here →** `GET http://localhost:3000/api/patterns/` for a full route map.
