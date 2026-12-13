# ⛓️ Middleware / Pipeline Pattern (Chain of Responsibility)

> Implemented in [`Pipeline.js`](./Pipeline.js) (Class) and [`Pipeline.fp.js`](./Pipeline.fp.js) (Functional).

---

## Why We Need It (The Problem Without Middleware)

Without a pipeline, every route handler would have to duplicate 100+ lines of:
1. Check if the user is logged in (**Auth**)
2. Check if the user is spamming (**Rate Limit**)
3. Validate `req.body` (**Validation**)
4. Log the request (**Logging**)
5. Run business logic (**Controller**)

Across 40 routes, you would copy-paste that boilerplate 40 times.

---

## Real-World Uses

### 1. Express HTTP Request Chain (Every API)
```
Request → cors → rateLimiter → verifyJWT → validate(zodSchema) → controller → errorHandler
```
* Each step does **one job** and calls `next()`.
* If `verifyJWT` fails, it returns `401 Unauthorized` immediately — the controller never runs.

### 2. Webhook Processing (Stripe / Razorpay / GitHub)
```
Webhook → verifySignature → checkIdempotency → updateOrderInDB → sendReceipt
```
* If the signature is invalid, step 1 stops the chain before touching your database.

### 3. Axios Interceptors (Frontend / Microservice Calls)
* **Request pipeline:** Automatically attach `Authorization: Bearer <token>` to every outgoing API call.
* **Response pipeline:** If an API returns `401`, automatically refresh the JWT token and retry.

### 4. Mongoose Hooks (`schema.pre("save")`)
* Before saving a `User` to MongoDB, a pre-save middleware hashes the password, then calls `next()`.

---

## Key Benefits
* **Reusable:** Write `verifyJWT` once, attach it to 50 routes.
* **Early exit:** Bad requests get blocked at step 1 before touching your database.
* **Easy to reorder/add:** Need rate limiting? Drop `.use(rateLimiter)` into the chain without touching any controller.
