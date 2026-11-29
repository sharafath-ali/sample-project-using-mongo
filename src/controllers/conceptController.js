// ============================================================
// 📁 src/controllers/conceptController.js
// Controllers for Level 1 Backend Design Principles
// ============================================================

const L1 = require("../concepts/level1Principles");

// ════════════════════════════════════════════════════════════
// LEVEL 1 — Code Design Principles
// ════════════════════════════════════════════════════════════

exports.dryKissYagni = (req, res) => {
  const {
    title = "Backend Design Principles!",
    price = 1000,
    qty = 2,
    discountPct = 10,
  } = req.body;
  res.json({
    level: "Level 1",
    principles: ["DRY", "KISS", "YAGNI"],
    dryInvoice: L1.calculateInvoice({ price, qty, discountPct }),
    kissSlug: L1.createSlug(title),
    yagniUserDto: L1.toPublicUser({
      id: 1,
      name: "Shara",
      role: "admin",
      internalHash: "secret",
      unusedField: true,
    }),
  });
};

// Separation of Concerns (SoC):
// Each function handles ONE distinct responsibility instead of mixing everything in the controller:
//   1. validateOrderInput()  → Input Validation only (checks required fields/types)
//   2. computeOrderPricing() → Business Logic only (VIP discount, tax, totals)
//   3. formatOrderResponse() → Presentation/Formatting only (shapes the JSON receipt)
//   4. res.json()            → HTTP Transport only (status codes & sending response)
// Benefit: You can change tax rules or response format independently without breaking each other.
exports.separationOfConcerns = (req, res) => {
  const check = L1.validateOrderInput(req.body);
  if (!check.valid)
    return res
      .status(400)
      .json({
        level: "Level 1",
        concept: "Separation of Concerns",
        errors: check.errors,
      });
  const pricing = L1.computeOrderPricing(req.body);
  const formatted = L1.formatOrderResponse(pricing);
  res.json({
    level: "Level 1",
    concept: "Separation of Concerns",
    flow: "validateOrderInput() → computeOrderPricing() → formatOrderResponse()",
    result: formatted,
  });
};

exports.cohesionAndCoupling = (req, res) => {
  const {
    item = "Keyboard",
    price = 2500,
    recipient = "shara@example.com",
  } = req.body;
  const tokenHelper = new L1.TokenHelper();
  const token = tokenHelper.sign({ user: recipient });
  // Low coupling: inject any notifier without changing CheckoutService
  const mockNotifier = {
    send: (to, msg) => ({ deliveredTo: to, msg, via: "InjectedNotifier" }),
  };
  const checkout = new L1.CheckoutService(mockNotifier);

  res.json({
    level: "Level 1",
    concept: "High Cohesion & Low Coupling",
    highCohesionAuthToken: { token, decoded: tokenHelper.verify(token) },
    lowCouplingCheckout: checkout.complete({ item, price }, recipient),
  });
};
