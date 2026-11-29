// ============================================================
// 📁 src/patterns/middleware/Pipeline.js
// PATTERN: Middleware (Chain of Responsibility)
// ============================================================
//
// 🧠 WHAT IS MIDDLEWARE PATTERN?
//   "A chain of handlers. Each handler processes a request and
//    either PASSES it to the next handler or STOPS the chain.
//    Request flows through handlers one by one — like a pipeline."
//
//   This is exactly what Express middleware does:
//     app.use(logger)      → logs the request
//     app.use(auth)        → checks token
//     app.use(validate)    → validates body
//     app.use(controller)  → handles business logic
//
// 🔁 WHERE YOU USE IT WITHOUT KNOWING:
//   - Express app.use() / router.use()   ← THE middleware pattern!
//   - Axios interceptors                  ← request/response pipeline
//   - Mongoose pre/post hooks             ← save/find middleware
//   - Webpack loaders                     ← transform pipeline
//   - Redux middleware (thunk, saga)      ← action pipeline
//
// 🛠️ REAL-WORLD USE-CASE HERE:
//   Custom pipeline that processes an order through steps:
//     1. Validate  → 2. Enrich  → 3. Log  → 4. Done
//   Each middleware calls next() to pass forward, or throws to stop.
// ============================================================

// ── Pipeline Builder ─────────────────────────────────────────
class Pipeline {
  constructor() {
    this._middlewares = [];
  }

  // Add a middleware to the pipeline
  use(name, fn) {
    this._middlewares.push({ name, fn });
    return this; // chainable
  }

  // Run the pipeline — just like Express internals
  async run(context) {
    const steps  = [];
    let   index  = 0;

    const next = async () => {
      if (index >= this._middlewares.length) return;
      const { name, fn } = this._middlewares[index++];
      const start = Date.now();

      await fn(context, next);

      steps.push({
        step:     index,
        handler:  name,
        duration: `${Date.now() - start}ms`,
        passed:   true,
      });
    };

    try {
      await next();
      return { success: true, context, steps };
    } catch (err) {
      steps.push({ step: index, handler: this._middlewares[index - 1]?.name, error: err.message });
      return { success: false, stoppedAt: this._middlewares[index - 1]?.name, error: err.message, steps };
    }
  }
}

// ── Concrete Middleware Functions ────────────────────────────

function validateOrder(context, next) {
  if (!context.order.item)   throw new Error("Validation failed: 'item' is required");
  if (!context.order.amount) throw new Error("Validation failed: 'amount' is required");
  if (context.order.amount <= 0) throw new Error("Validation failed: amount must be > 0");
  context.order._validated = true;
  return next(); // pass to next middleware
}

function enrichOrder(context, next) {
  // Add computed fields — enrich the order
  context.order.tax     = +(context.order.amount * 0.18).toFixed(2); // 18% GST
  context.order.total   = +(context.order.amount + context.order.tax).toFixed(2);
  context.order.orderId = `ORD-${Date.now()}`;
  context.order._enriched = true;
  return next();
}

function logOrder(context, next) {
  context.order._log = {
    logged: true,
    at: new Date().toISOString(),
    message: `Order ${context.order.orderId} logged to audit trail`,
  };
  return next();
}

function finalizeOrder(context, next) {
  context.order.status = "CONFIRMED";
  context.order._finalized = true;
  // End of chain — no next() needed
}

// ── Build the pipeline ───────────────────────────────────────
function buildOrderPipeline() {
  return new Pipeline()
    .use("ValidateOrder",  validateOrder)
    .use("EnrichOrder",    enrichOrder)
    .use("LogOrder",       logOrder)
    .use("FinalizeOrder",  finalizeOrder);
}

module.exports = { Pipeline, buildOrderPipeline };
