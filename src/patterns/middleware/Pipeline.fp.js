// ============================================================
// 📁 src/patterns/middleware/Pipeline.fp.js
// PATTERN: Middleware / Chain of Responsibility (FP Style)
// ============================================================
//
// 🧠 WHAT IS MIDDLEWARE?
//   A chain of handlers where each step processes `context` and
//   calls `next()` to pass control forward, or throws to stop
//   the chain early (e.g. validation failure).
//
// 🔁 FP CONCEPTS USED:
//   - Function composition via `reduceRight`
//   - Immutable context updates at each pipeline step
//
// 🆚 CLASS vs FP:
//   Class: new Pipeline().use("A", fnA).use("B", fnB).run(ctx)
//   FP:    runPipeline([["A", fnA], ["B", fnB]], ctx)
// ============================================================

// ── Pure Composition Runner (replaces `class Pipeline`) ──────
const runPipeline = async (middlewares, initialContext) => {
  const steps = [];
  let currentHandler = "unknown";

  // Build chain from right to left so index 0 runs FIRST
  const runner = middlewares.reduceRight(
    (next, [name, fn]) =>
      async (ctx) => {
        currentHandler = name;
        const start = Date.now();
        await fn(ctx, () => next(ctx));
        steps.push({
          handler: name,
          duration: `${Date.now() - start}ms`,
          passed: true,
        });
      },
    async () => {} // terminal no-op at end of chain
  );

  try {
    await runner(initialContext);
    return { success: true, context: initialContext, steps: [...steps].reverse() };
  } catch (err) {
    steps.push({ handler: currentHandler, error: err.message });
    return { success: false, stoppedAt: currentHandler, error: err.message, steps };
  }
};

// ── Middleware Functions ─────────────────────────────────────
const validateOrder = (context, next) => {
  if (!context.order.item) throw new Error("Validation failed: 'item' is required");
  if (!context.order.amount) throw new Error("Validation failed: 'amount' is required");
  if (context.order.amount <= 0) throw new Error("Validation failed: amount must be > 0");
  context.order = { ...context.order, _validated: true };
  return next();
};

const enrichOrder = (context, next) => {
  const tax = +(context.order.amount * 0.18).toFixed(2);
  context.order = {
    ...context.order,
    tax,
    total: +(context.order.amount + tax).toFixed(2),
    orderId: `ORD-${Date.now()}`,
    _enriched: true,
  };
  return next();
};

const logOrder = (context, next) => {
  context.order = {
    ...context.order,
    _log: {
      logged: true,
      at: new Date().toISOString(),
      message: `Order ${context.order.orderId} logged to audit trail`,
    },
  };
  return next();
};

const finalizeOrder = (context) => {
  context.order = { ...context.order, status: "CONFIRMED", _finalized: true };
};

// Pre-composed reusable order pipeline
const processOrderPipeline = (context) =>
  runPipeline(
    [
      ["ValidateOrder", validateOrder],
      ["EnrichOrder", enrichOrder],
      ["LogOrder", logOrder],
      ["FinalizeOrder", finalizeOrder],
    ],
    context
  );

module.exports = {
  runPipeline,
  processOrderPipeline,
  validateOrder,
  enrichOrder,
  logOrder,
  finalizeOrder,
};
