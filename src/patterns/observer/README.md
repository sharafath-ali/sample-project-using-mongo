# 👁️ Observer Pattern (Pub/Sub)

> Implemented in [`EventBus.js`](./EventBus.js) (Class) and [`EventBus.fp.js`](./EventBus.fp.js) (Functional).

## Why We Need It
Without Observer, a `registerUser()` function has to directly call `emailService`, `analyticsService`, `auditLog`, and `crmSync`. Every new side effect bloats the core function and risks breaking signup if a non-critical service fails.

## Real-World Uses
1. **Decoupling Side Effects:** Emit `user:registered` or `order:paid` once; email, analytics, and audit listeners react independently.
2. **Real-Time Apps (`socket.io`) & Redis Pub/Sub:** Broadcast live chat messages or dashboard updates to multiple connected clients/servers.
3. **Mongoose Lifecycle Hooks:** `schema.post("save", fn)` automatically invalidates caches or syncs search indexes whenever a document is saved.
