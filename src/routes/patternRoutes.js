// ============================================================
// 📁 src/routes/patternRoutes.js
// Design Pattern demos — all 10 patterns
// EXISTING routes (/api/users, /api/posts) are NOT touched.
// ============================================================

const express = require("express");
const router  = express.Router();
const ctrl    = require("../controllers/patternController");

// ── Overview ─────────────────────────────────────────────────
router.get("/", (req, res) => {
  res.json({
    message: "🎨 Design Patterns Demo — 10 Patterns",
    patterns: {
      "1_singleton":   { GET:  "/api/patterns/singleton/info", POST: "/api/patterns/singleton/log", logs: "/api/patterns/singleton/logs" },
      "2_factory":     { POST: "/api/patterns/factory/notify" },
      "3_strategy":    { POST: "/api/patterns/strategy/sort" },
      "4_adapter":     { POST: "/api/patterns/adapter/pay", refund: "/api/patterns/adapter/refund" },
      "5_repository":  { GET:  "/api/patterns/repository/products", POST: "/api/patterns/repository/products", low_stock: "/api/patterns/repository/products/low-stock" },
      "6_di":          { GET:  "/api/patterns/di/info", POST: "/api/patterns/di/order" },
      "7_middleware":  { POST: "/api/patterns/middleware/process-order" },
      "8_observer":    { GET:  "/api/patterns/observer/info", POST: "/api/patterns/observer/emit", history: "/api/patterns/observer/history" },
      "9_decorator":   { GET:  "/api/patterns/decorator/info", fetch: "/api/patterns/decorator/fetch?userId=u1&demo=all" },
      "10_cqrs":       {
        commands: { POST: "/api/patterns/cqrs/users", PUT: "/api/patterns/cqrs/users/:id", DELETE: "/api/patterns/cqrs/users/:id" },
        queries:  { GET: "/api/patterns/cqrs/users, /api/patterns/cqrs/users/:id, /api/patterns/cqrs/command-log" },
      },
    },
  });
});

// ── 1. SINGLETON (Logger) ────────────────────────────────────
router.get ("/singleton/info", ctrl.getSingletonInfo);
router.post("/singleton/log",  ctrl.addLog);
router.get ("/singleton/logs", ctrl.getLogs);

// ── 2. FACTORY (Notification) ────────────────────────────────
router.post("/factory/notify", ctrl.sendNotification);

// ── 3. STRATEGY (Sorter) ────────────────────────────────────
router.post("/strategy/sort", ctrl.sortData);

// ── 4. ADAPTER (Payment) ────────────────────────────────────
router.post("/adapter/pay",    ctrl.makePayment);
router.post("/adapter/refund", ctrl.refundPayment);

// ── 5. REPOSITORY (Products) ─────────────────────────────────
// ?category=electronics  ?maxPrice=1000
router.get   ("/repository/products/low-stock", ctrl.lowStockAlert);           // must be before /:id
router.get   ("/repository/products",           ctrl.listProducts);
router.get   ("/repository/products/:id",       ctrl.getProduct);
router.post  ("/repository/products",           ctrl.createProduct);
router.put   ("/repository/products/:id",       ctrl.updateProduct);
router.delete("/repository/products/:id",       ctrl.deleteProduct);

// ── 6. DEPENDENCY INJECTION ──────────────────────────────────
router.get ("/di/info",  ctrl.getDIInfo);
router.post("/di/order", ctrl.placeOrder);

// ── 7. MIDDLEWARE / CHAIN OF RESPONSIBILITY ──────────────────
router.post("/middleware/process-order", ctrl.processOrder);

// ── 8. OBSERVER (Event Bus) ──────────────────────────────────
router.get ("/observer/info",    ctrl.getObserverInfo);
router.post("/observer/emit",    ctrl.emitUserEvent);
router.get ("/observer/history", ctrl.getEventHistory);

// ── 9. DECORATOR ─────────────────────────────────────────────
// ?userId=abc  ?demo=all|plain|retry   (use userId=fail to test retry)
router.get("/decorator/info",  ctrl.getDecoratorInfo);
router.get("/decorator/fetch", ctrl.fetchWithDecorators);

// ── 10. CQRS ─────────────────────────────────────────────────
// COMMAND side (writes)
router.post  ("/cqrs/users",     ctrl.cqrsCreateUser);
router.put   ("/cqrs/users/:id", ctrl.cqrsUpdateUser);
router.delete("/cqrs/users/:id", ctrl.cqrsDeleteUser);
// QUERY side (reads)
router.get   ("/cqrs/users",          ctrl.cqrsListUsers);
router.get   ("/cqrs/users/:id",      ctrl.cqrsGetUser);
router.get   ("/cqrs/command-log",    ctrl.cqrsCommandLog);

module.exports = router;
