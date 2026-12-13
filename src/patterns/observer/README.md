# 👁️ Observer Pattern (Pub/Sub)

> Implemented in [`EventBus.js`](./EventBus.js) (Class) and [`EventBus.fp.js`](./EventBus.fp.js) (Functional).

## Why We Need It
Without Observer, a `registerUser()` function has to directly call `emailService`, `analyticsService`, `auditLog`, and `crmSync`. Every new side effect bloats the core function and risks breaking signup if a non-critical service fails.

---

## How `EventBus.fp.js` Works (Step by Step)

### Step 1: `createEventBus()` sets up private state
Inside the closure, it creates two private variables that nothing outside can mutate directly:
* `listeners = {}` — a map of `{ eventName: [ { name, fn }, ... ] }`
* `history = []` — an audit log of every event emitted

### Step 2: `.on(event, listenerName, fn)` — Subscribe (Just Adds to the List)
Calling `userEventBus.on("user:registered", ...)` **does NOT run anything yet**. It simply saves `{ name, fn }` into `listeners["user:registered"]`:

```js
// After 3 .on() calls, listeners looks like this:
{
  "user:registered": [
    { name: "WelcomeEmailService", fn: (user) => ... },
    { name: "AnalyticsService",    fn: (user) => ... },
    { name: "AuditLogService",     fn: (user) => ... },
  ]
}
```
It also returns an `unsubscribe()` function `() => off(event, listenerName)` so a caller can easily clean up later.

### Step 3: `.emit(event, payload)` — Publish (Actually Calls Every Subscriber)
When you call `await userEventBus.emit("user:registered", userData)`:
1. It looks up `listeners["user:registered"]`.
2. It runs **all** subscriber `fn(userData)` functions **concurrently** with `Promise.all(...)`.
3. Each subscriber is wrapped in `try/catch` so if `AnalyticsService` throws an error, `WelcomeEmailService` still succeeds.
4. It records `{ event, payload, firedAt, listeners: results }` into `history` and returns it.

### Step 4: `.getHistory(event)` & `.off(event, listenerName)`
* `getHistory("user:registered")` returns past emitted events (all or filtered by event name).
* `off("user:registered", "AnalyticsService")` removes that subscriber so future `.emit()` calls skip it.

---

## Real-World Uses
1. **Decoupling Side Effects:** Emit `user:registered` or `order:paid` once; email, analytics, and audit listeners react independently.
2. **Real-Time Apps (`socket.io`) & Redis Pub/Sub:** Broadcast live chat messages or dashboard updates to multiple connected clients/servers.
3. **Mongoose Lifecycle Hooks:** `schema.post("save", fn)` automatically invalidates caches or syncs search indexes whenever a document is saved.
